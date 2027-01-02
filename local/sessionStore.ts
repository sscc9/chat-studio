import { spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

export type SavedSession = {
    owner: string;
    client: string;
    sub: string;
    models: string[];
    tokens: { access: string; refresh?: string; expiry: number };
};

// Never pass credentials in command-line arguments, environment variables or temporary plaintext files.
function dpapi(operation: 'Protect' | 'Unprotect', bytes: Buffer) {
    const script = `
        $ErrorActionPreference = 'Stop'
        Add-Type -AssemblyName System.Security
        $bytes = [Convert]::FromBase64String([Console]::In.ReadToEnd())
        $result = [Security.Cryptography.ProtectedData]::${operation}($bytes, $null, 'CurrentUser')
        [Console]::Out.Write([Convert]::ToBase64String($result))
    `;
    const exe = join(process.env.SystemRoot!, 'System32/WindowsPowerShell/v1.0/powershell.exe');
    const run = spawnSync(exe, ['-NoProfile', '-NonInteractive', '-Command', script], {
        input: bytes.toString('base64'), encoding: 'utf8', windowsHide: true, timeout: 10000
    });
    if (run.status !== 0 || !run.stdout) throw Error('Windows 登录凭据加密服务不可用');
    return Buffer.from(run.stdout, 'base64');
}

export function windowsSessionStore(directory = process.env.LOCALAPPDATA) {
    if (process.platform !== 'win32' || !directory) return undefined;
    const file = join(directory, 'ChatStudio', 'chatgpt-session.dpapi');
    return {
        load(): SavedSession | undefined {
            if (!existsSync(file)) return;
            return JSON.parse(dpapi('Unprotect', readFileSync(file)).toString('utf8'));
        },
        save(session: SavedSession) {
            const encrypted = dpapi('Protect', Buffer.from(JSON.stringify(session)));
            mkdirSync(dirname(file), {recursive:true});
            const tmp = file + '.' + randomUUID() + '.tmp';
            try {
                writeFileSync(tmp, encrypted, {flag:'wx', flush:true});
                renameSync(tmp, file);
            } finally {
                rmSync(tmp, {force:true});
            }
        },
        clear() { rmSync(file, {force:true}); }
    };
}
