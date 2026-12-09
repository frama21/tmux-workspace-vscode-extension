import { execFile } from "node:child_process"
import { TMUX_TIMEOUT_MS } from "../constants"
import type { TmuxRunner, TmuxRunnerOptions } from "../types"

/** Thrown when the tmux binary is not installed. */
export class TmuxNotFoundError extends Error {}

/** Thrown when tmux exits non-zero; carries its stderr. */
export class TmuxCommandError extends Error {
  readonly stderr: string
  constructor(stderr: string) {
    super(stderr.trim() || "tmux command failed")
    this.stderr = stderr
  }
}

/**
 * Creates a runner that executes tmux via execFile (no shell), optionally on a named socket.
 * @param options - Runner options, such as an isolated socket name.
 * @returns Function that runs one tmux command and resolves with its stdout.
 */
export function createTmuxRunner(options: TmuxRunnerOptions = {}): TmuxRunner {
  const prefix = options.socketName ? ["-L", options.socketName] : []
  return args =>
    new Promise((resolve, reject) => {
      execFile("tmux", [...prefix, ...args], { timeout: TMUX_TIMEOUT_MS }, (error, stdout, stderr) => {
        if (!error) return resolve(stdout)
        if ("code" in error && error.code === "ENOENT") return reject(new TmuxNotFoundError("tmux not found"))
        reject(new TmuxCommandError(stderr || error.message))
      })
    })
}
