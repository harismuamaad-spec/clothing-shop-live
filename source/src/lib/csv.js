/** Builds CSV text. Cells that a spreadsheet could read as a formula are prefixed with an apostrophe. */
export function toCsv(rows) {
    return rows
        .map((row) => row
        .map((cell) => {
        let s = String(cell);
        if (typeof cell === 'string' && /^[=+\-@\t\r]/.test(s))
            s = `'${s}`;
        return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    })
        .join(','))
        .join('\r\n');
}

/** Saves a text file. Uses the claude.ai download prompt when published there, a normal browser download otherwise. */
export async function saveFile(filename, content, type) {
    const claude = window.claude;
    if (claude?.use) {
        const downloads = await claude.use('downloads');
        if (!downloads)
            return false;
        try {
            await downloads.save({ filename, data: content });
            return true;
        }
        catch {
            return false;
        }
    }
    const url = URL.createObjectURL(new Blob([content], { type }));
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return true;
}

