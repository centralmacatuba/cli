# Security Policy

## Supported versions

Security fixes are developed against the latest code on the default branch. The npm package is not published yet.

## Reporting a vulnerability

Please do not report suspected vulnerabilities in public issues, discussions, or pull requests.

Use GitHub's private vulnerability reporting flow for this repository when it is available: open the repository's **Security** tab and choose **Report a vulnerability**. Include the affected revision, impact, reproduction steps, and any relevant logs after removing tokens, passwords, personal data, and other secrets.

If private vulnerability reporting is unavailable, contact the repository maintainers through a private channel before sharing technical details publicly.

## Scope and sensitive data

- Never include API keys, OAuth tokens, refresh tokens, device codes, vault passphrases, or private keys in reports.
- The CLI must not print credentials in logs or command output.
- CM ID credentials are stored in an encrypted local vault; configuration files are not a secret store.
- The public API is currently anonymous and does not accept CM ID access tokens. Do not treat CLI login as authorization to private APIs or infrastructure.
