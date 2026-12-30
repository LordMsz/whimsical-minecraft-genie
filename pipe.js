exports.PIPE = process.platform === 'win32'
  ? '\\\\.\\pipe\\whimsical-minecraft-genie'
  : require('path').join(require('os').homedir(), '.whimsical-minecraft-genie.sock')
