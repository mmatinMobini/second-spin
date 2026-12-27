import fs from 'node:fs';
import path from 'node:path';

/** Clears photos uploaded by previous e2e runs (the directory itself is kept). */
export default function globalSetup(): void {
  const uploadDir = path.resolve('.tmp-e2e-uploads');
  if (!fs.existsSync(uploadDir)) return;
  for (const entry of fs.readdirSync(uploadDir)) {
    fs.rmSync(path.join(uploadDir, entry), { recursive: true, force: true });
  }
}
