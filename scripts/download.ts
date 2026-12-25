import fs from "node:fs";
import { run } from "./run.ts";

/** Has the directory that is in a .tar.gz of the same name in downloads/. */
export async function download(name: string, url: string): Promise<string> {
    const directory = `downloads/${name}`;
    if (!fs.existsSync(directory)) {
        console.log(url);
        const response = await fetch(url);
        if (!response.ok) {
            console.error(`${response.status} ${response.statusText}`);
            process.exit(1);
        }
        const archive = `${directory}.tar.gz`;
        fs.mkdirSync("downloads", { recursive: true });
        fs.writeFileSync(archive, await response.bytes());
        await run(["tar", "-xzf", archive, "-C", "downloads"]);
        fs.rmSync(archive);
    }
    return directory;
}
