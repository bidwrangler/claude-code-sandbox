interface DockerConfig {
    socketPath?: string;
}
/**
 * Detects whether Docker or Podman is available and returns appropriate configuration
 * @param customSocketPath - Optional custom socket path from configuration
 */
export declare function getDockerConfig(customSocketPath?: string): DockerConfig;
/**
 * Checks if we're using Podman based on the socket path
 */
export declare function isPodman(config: DockerConfig): boolean;
export {};
//# sourceMappingURL=docker-config.d.ts.map