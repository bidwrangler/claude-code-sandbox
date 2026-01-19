import { SandboxConfig } from "./types";
export declare class ClaudeSandbox {
    private docker;
    private git;
    private config;
    private credentialManager;
    private gitMonitor;
    private containerManager;
    private ui;
    private webServer?;
    constructor(config: SandboxConfig);
    run(): Promise<void>;
    private verifyGitRepo;
    private prepareContainer;
    private handleCommit;
    private pushBranch;
    private pushBranchAndCreatePR;
    private cleanup;
}
export * from "./types";
//# sourceMappingURL=index.d.ts.map