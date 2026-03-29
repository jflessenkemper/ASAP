module.exports = {
  apps: [
    {
      name: 'asap-bot',
      script: 'dist/index.js',
      cwd: '/opt/asap-bot/server',
      instances: 1,
      exec_mode: 'fork',
      env: {},
    },
  ],
};
