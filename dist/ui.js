"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.UIManager = void 0;
const chalk_1 = __importDefault(require("chalk"));
const inquirer_1 = __importDefault(require("inquirer"));
const ora_1 = __importDefault(require("ora"));
class UIManager {
    showCommitNotification(commit) {
        console.log("\n" + chalk_1.default.yellow("━".repeat(80)));
        console.log(chalk_1.default.yellow.bold("🔔 New Commit Detected!"));
        console.log(chalk_1.default.yellow("━".repeat(80)));
        console.log(chalk_1.default.white(`Hash: ${commit.hash.substring(0, 8)}`));
        console.log(chalk_1.default.white(`Author: ${commit.author}`));
        console.log(chalk_1.default.white(`Date: ${commit.date}`));
        console.log(chalk_1.default.white(`Message: ${commit.message}`));
        console.log(chalk_1.default.white(`Files changed: ${commit.files.length}`));
        commit.files.forEach((file) => {
            console.log(chalk_1.default.gray(`  - ${file}`));
        });
        console.log(chalk_1.default.yellow("━".repeat(80)) + "\n");
    }
    showDiff(diff) {
        console.log(chalk_1.default.blue.bold("\n📝 Diff:"));
        console.log(chalk_1.default.blue("─".repeat(80)));
        // Apply syntax highlighting to diff
        const lines = diff.split("\n");
        lines.forEach((line) => {
            if (line.startsWith("+") && !line.startsWith("+++")) {
                console.log(chalk_1.default.green(line));
            }
            else if (line.startsWith("-") && !line.startsWith("---")) {
                console.log(chalk_1.default.red(line));
            }
            else if (line.startsWith("@@")) {
                console.log(chalk_1.default.cyan(line));
            }
            else if (line.startsWith("diff --git")) {
                console.log(chalk_1.default.yellow.bold(line));
            }
            else {
                console.log(line);
            }
        });
        console.log(chalk_1.default.blue("─".repeat(80)) + "\n");
    }
    async askCommitAction() {
        const { action } = await inquirer_1.default.prompt([
            {
                type: "list",
                name: "action",
                message: "What would you like to do?",
                choices: [
                    { name: "Continue working", value: "nothing" },
                    { name: "Push branch to remote", value: "push" },
                    { name: "Push branch and create PR", value: "push-pr" },
                    { name: "Exit claude-code-sandbox", value: "exit" },
                ],
            },
        ]);
        return action;
    }
    showSpinner(message) {
        return (0, ora_1.default)(message).start();
    }
    showSuccess(message) {
        console.log(chalk_1.default.green(`✓ ${message}`));
    }
    showError(message) {
        console.log(chalk_1.default.red(`✗ ${message}`));
    }
    showWarning(message) {
        console.log(chalk_1.default.yellow(`⚠ ${message}`));
    }
    showInfo(message) {
        console.log(chalk_1.default.blue(`ℹ ${message}`));
    }
}
exports.UIManager = UIManager;
//# sourceMappingURL=ui.js.map