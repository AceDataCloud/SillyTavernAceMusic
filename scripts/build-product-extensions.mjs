import { copyFile, mkdir, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { services } from '../services.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const [destination, ...requested] = process.argv.slice(2);
const serviceIds = [...new Set(requested.length ? requested : services.keys())];

if (!destination || serviceIds.some(id => !services.has(id))) {
    console.error('Usage: node scripts/build-product-extensions.mjs <new-output-directory> [service ...]');
    console.error('Services: ' + [...services.keys()].join(', '));
    process.exit(1);
}

const output = resolve(destination);
await mkdir(output);
for (const serviceId of serviceIds) {
    const service = services.get(serviceId);
    const id = 'SillyTavern' + service.name.replaceAll(' ', '') + 'Tasks';
    const title = service.name + ' Scene Tasks';
    const packagePath = join(output, id);
    await mkdir(join(packagePath, 'icons'), { recursive: true });
    for (const file of ['LICENSE', 'scene.mjs', 'style.css', 'tasks.mjs', `icons/${serviceId}.png`]) {
        await copyFile(join(root, file), join(packagePath, file));
    }

    const manifest = {
        display_name: title,
        loading_order: 100,
        requires: [],
        optional: [],
        js: 'index.js',
        css: 'style.css',
        author: 'Ace Data Cloud',
        version: '1.0.0',
    };
    const scene = { id: 'ace-scene-' + serviceId, title, icon: serviceId };
    await writeFile(join(packagePath, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
    await writeFile(join(packagePath, 'index.js'),
        `import { loadScene } from './scene.mjs';\n\nloadScene(${JSON.stringify(scene)});\n`);
    await writeFile(join(packagePath, 'services.mjs'),
        `export const services = new Map(${JSON.stringify([[serviceId, service]], null, 4)});\n`);

    const example = service.kind === 'audio'
        ? 'Select an arrangement from a completed task, press Play and optionally loop it during the chat.'
        : 'Choose a result from a completed task and select **Show in this chat** to preview it as the backdrop.';
    await writeFile(join(packagePath, 'README.md'), `# ${title} for SillyTavern

![${service.name}](icons/${serviceId}.png)

Retrieve an existing ${service.name} task in the Extensions drawer. ${example}

## Install

Use **Extensions → Install extension** in SillyTavern with the URL of the Git repository containing these files at its root. The repository name used for catalog submissions is \`${id}\`. Reload if prompted.

## Load an existing task

Open a chat and expand **Extensions → ${title}**. Enter the task ID and an [application token](https://platform.acedata.cloud/console/applications) that can access ${service.name}. Press **Load media**. Pending tasks can be checked again after they finish.

The form starts blank. The browser sends the token only to the ${service.name} task lookup endpoint. It clears the form and removes the current scene media on chat changes. The extension requires HTTPS media links and uses the existing task ID to retrieve results. It has no server plugin requirements.

[Support and issues](https://github.com/AceDataCloud/SillyTavernAceMusic/issues)
`);
    console.log(`${serviceId}: ${packagePath}`);
}
