import { SimpleGit } from "simple-git";
import { EventEmitter } from "events";
export declare class GitMonitor extends EventEmitter {
    private git;
    private watcher;
    private lastCommitHash;
    private monitoring;
    constructor(git: SimpleGit);
    start(_branchName: string): Promise<void>;
    stop(): Promise<void>;
    private checkForNewCommit;
    private getCommitInfo;
    private startPolling;
}
//# sourceMappingURL=git-monitor.d.ts.map