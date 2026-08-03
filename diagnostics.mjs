import fs from 'fs';
import path from 'path';

console.log("🔍 Running Pre-Build Diagnostics...");

let passed = 0;
let failed = 0;

function check(name, condition, detail = "") {
    if (condition) {
        console.log(`  ✅ ${name}`);
        passed++;
    } else {
        console.error(`  ❌ ${name} ${detail ? `— ${detail}` : ""}`);
        failed++;
    }
}

check("App.tsx wrapper preserved", fs.existsSync('src/App.tsx'), "App.tsx deleted.");
check("App.orig.tsx exists", fs.existsSync('src/App.orig.tsx'), "Package App.tsx not renamed to App.orig.tsx.");
check("v15-pipeline.orig.ts created", fs.existsSync('src/lib/v15-pipeline.orig.ts'), "Complex override not renamed.");

if (fs.existsSync('src/App.tsx')) {
    const content = fs.readFileSync('src/App.tsx', 'utf-8');
    check("App.tsx points to .orig.tsx", content.includes('./App.orig') || content.includes('@/App.orig'), "App.tsx is pointing to the wrong file.");
}

if (fs.existsSync('src/lib/v15-pipeline.ts')) {
    const content = fs.readFileSync('src/lib/v15-pipeline.ts', 'utf-8');
    check("Local override points to .orig.ts", content.includes('./v15-pipeline.orig') || content.includes('@/lib/v15-pipeline.orig'), "Local override pointing wrong file.");
}

check("Pure shim dissolved (adversarial-engine.ts)", !fs.existsSync('src/lib/adversarial-engine.ts') || !fs.readFileSync('src/lib/adversarial-engine.ts', 'utf-8').includes('unkbv10'), "Pure shim not dissolved.");

let ghostImports = 0;
function walk(dir) {
    for (const file of fs.readdirSync(dir)) {
        const p = path.join(dir, file);
        if (fs.statSync(p).isDirectory()) walk(p);
        else if (p.endsWith('.ts') || p.endsWith('.tsx')) {
            const content = fs.readFileSync(p, 'utf-8');
            if (content.includes('unkbv10/') || content.includes('g31ppv2/') || content.includes('gpt56lxh/') || content.includes('veritas-co46t5b/')) {
                ghostImports++;
                console.error(`    ⚠ Ghost import found in ${p}`);
            }
        }
    }
}
walk('src');
check("Zero ghost package imports", ghostImports === 0, `${ghostImports} files reference old packages.`);

console.log(`\n📊 Results: ${passed} passed, ${failed} failed.`);
if (failed > 0) process.exit(1);