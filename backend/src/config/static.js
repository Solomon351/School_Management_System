const fs = require('fs');
const path = require('path');
const express = require('express');

const projectRoot = path.resolve(__dirname, '..', '..', '..');

function mountStaticFolders(app) {
  // Serve only the frontend asset folders; never expose the project root, backend, reference, node_modules, .env files, or .git.
  app.use('/css', express.static(path.join(projectRoot, 'css'), { dotfiles: 'deny' }));
  app.use('/js', express.static(path.join(projectRoot, 'js'), { dotfiles: 'deny' }));
  app.use('/html', express.static(path.join(projectRoot, 'html'), {
    dotfiles: 'deny',
    extensions: ['html']
  }));

  const assetsPath = path.join(projectRoot, 'assets');
  if (fs.existsSync(assetsPath) && fs.statSync(assetsPath).isDirectory()) {
    app.use('/assets', express.static(assetsPath, { dotfiles: 'deny' }));
  }
}

function rootIndexHasContent(indexPath) {
  if (!fs.existsSync(indexPath) || !fs.statSync(indexPath).isFile()) return false;
  const indexHtml = fs.readFileSync(indexPath, 'utf8');
  const body = indexHtml.match(/<body\b[^>]*>([\s\S]*?)<\/body>/i);
  if (!body) return Boolean(indexHtml.trim());
  return Boolean(body[1].replace(/<!--[\s\S]*?-->/g, '').trim());
}

module.exports = { mountStaticFolders, projectRoot, rootIndexHasContent };
