import { spawn } from "node:child_process";
import path from "node:path";

export const ROOT = path.dirname(import.meta.dirname);

/**
 * Runs a command in the repository's directory. If it fails, so does all. What
 * a quiet one says is shown only then, and otherwise returned.
 */
export function run(command: readonly string[], { quiet = false } = {}): Promise<string> {
    const [program = "", ...args] = command;
    return new Promise((resolve) => {
        const child = spawn(program, args, { cwd: ROOT, stdio: quiet ? "pipe" : "inherit" });
        const said: Buffer[] = [];
        child.stdout?.on("data", (data: Buffer) => said.push(data));
        child.stderr?.on("data", (data: Buffer) => said.push(data));
        child.on("error", (error: NodeJS.ErrnoException) => {
            console.error(error.code === "ENOENT" ? `${program} is not installed` : error.message);
            process.exit(1);
        });
        child.on("close", (code, signal) => {
            if (code !== 0) {
                process.stderr.write(Buffer.concat(said));
                console.error(`${program} ${signal ? `was killed by ${signal}` : "failed"}${process.env.VERBOSE ? `: ${command.join(" ")}` : " (VERBOSE=1 shows the command)"}`);
                process.exit(1);
            }
            resolve(Buffer.concat(said).toString());
        });
    });
}
