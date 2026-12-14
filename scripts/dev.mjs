import { spawn } from "node:child_process";


const children = [
  spawn("npm", ["run", "dev", "-w", "@ello/web"], {
    stdio: "inherit",
    env: process.env,
  }),
  spawn("npm", ["run", "dev", "-w", "@ello/voice"], {
    stdio: "inherit",
    env: process.env,
  }),
];

function shutdown() {
  for (const child of children) {
    child.kill("SIGTERM");
  }
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

for (const child of children) {
  child.on("exit", (code) => {
    if (code && code !== 0) {
      shutdown();
      process.exit(code);
    }
  });
}
