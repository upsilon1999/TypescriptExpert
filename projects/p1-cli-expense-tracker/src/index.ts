import { runCli } from "./cli/runner.js";
import { CliFatalError } from "./errors/cli-error.js";

/**
 * 极简 ESM 顶层入口：
 * 负责向 runCli 传入命令行参数、设置标准退出码，并统一收口不可预期的顶层异常。
 */
async function main(): Promise<void> {
  try {
    const exitCode = await runCli(process.argv.slice(2));
    process.exitCode = exitCode;
  } catch (rawError) {
    const fatalError =
      rawError instanceof CliFatalError
        ? rawError
        : new CliFatalError(
            "UNEXPECTED_CLI_CRASH",
            "CLI 运行期间发生未预期系统异常",
            rawError,
          );
    const rootCause =
      fatalError.cause instanceof Error
        ? fatalError.cause.message
        : String(fatalError.cause);
    console.error(`[系统异常:${fatalError.code}] ${fatalError.message}（根因：${rootCause}）`);
    process.exitCode = fatalError.exitCode;
  }
}

await main();
