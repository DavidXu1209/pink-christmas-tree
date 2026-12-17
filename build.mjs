import { execSync } from 'node:child_process';

const common = [
    'npx --yes esbuild js/main.js',
    '--bundle --format=iife --target=es2020',
    '"--alias:three=./libs/three/build/three.module.js"',
    '"--alias:three/addons=./libs/three/examples/jsm"'
].join(' ');

function build(outfile, siteFile) {
    const cmd = `${common} --outfile=${outfile} "--alias:site-config=./js/${siteFile}"`;
    execSync(cmd, { stdio: 'inherit' });
}

build('dist/app.bundle.js', 'site-princess.js');
build('dist/app.blank.bundle.js', 'site-blank.js');

console.log('两个包都打好了。发布前把 index.html / blank.html 里的 ?v= 加一，微信才会拉到新文件。');
