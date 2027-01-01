# MAWA Security Policy

## Security principles

- Use least privilege for users, agents, tools, and integrations.
- Keep API keys and tokens in server-side secret storage or local environment files excluded from Git.
- Never commit credentials, private keys, personal access tokens, or production data.
- Validate and constrain all tool inputs and outputs.
- Isolate code execution and untrusted files in sandboxes.
- Require explicit approval for external, sensitive, destructive, financial, or irreversible actions.
- Keep audit records for consequential actions without logging secrets.
- Provide cancellation, revocation, and rollback where technically possible.

## Reporting a vulnerability

Please do not publish exploitable details in a public issue. Contact the repository owner privately through GitHub's available security contact mechanisms. Include the affected component, impact, and safe reproduction information.

## Scope

MAWA is an evolving project. Security controls must be tested before the platform is used with sensitive accounts or real-world systems. A documented control is not proof that it is implemented.
