// pm2 ile 7/24 çalıştırma yapılandırması.
// Kullanım:  pm2 start ecosystem.config.cjs
module.exports = {
  apps: [{
    name: 'shielded-wall',
    script: 'src/server.js',
    cwd: __dirname,
    autorestart: true,
    max_restarts: 20,
    restart_delay: 3000,
    env: { NODE_ENV: 'production' },
  }],
};
