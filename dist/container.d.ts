import Docker from "dockerode";
import { SandboxConfig } from "./types";
export declare class ContainerManager {
    private docker;
    private config;
    private containers;
    constructor(docker: Docker, config: SandboxConfig);
    start(containerConfig: any): Promise<string>;
    private ensureImage;
    private buildDefaultImage;
    private buildImage;
    private createContainer;
    private prepareEnvironment;
    private prepareVolumes;
    private _copyWorkingDirectory;
    private _copyClaudeConfig;
    private _copyGitConfig;
    private setupGitAndStartupScript;
    private runSetupCommands;
    cleanup(): Promise<void>;
}
//# sourceMappingURL=container.d.ts.map