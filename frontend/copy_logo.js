const fs = require('fs');
const path = require('path');

const downloadsDir = path.join(__dirname, '../../');
const targetPath = path.join(__dirname, 'public/logo.png');

try {
    const files = fs.readdirSync(downloadsDir);
    const imageFiles = files
        .filter(file => /^download.*?\.(png|jpg|jpeg|webp)$/i.test(file))
        .map(file => {
            const filePath = path.join(downloadsDir, file);
            const stat = fs.statSync(filePath);
            return { path: filePath, mtime: stat.mtimeMs };
        })
        .sort((a, b) => b.mtime - a.mtime);

    if (imageFiles.length > 0) {
        const latest = imageFiles[0];
        console.log(`Copying latest image: ${latest.path} (mtime: ${new Date(latest.mtime)})`);
        fs.copyFileSync(latest.path, targetPath);
        console.log(`Updated logo.png successfully!`);
    } else {
        console.log("No download images found.");
    }
} catch (e) {
    console.error("Error copy:", e.message);
}
