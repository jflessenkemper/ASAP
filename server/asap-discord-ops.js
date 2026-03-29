require('dotenv').config();
const { Client, GatewayIntentBits, ChannelType } = require('discord.js');

const AGENTS = [
  { id: 'executive-assistant', name: 'Riley', channelName: '📋-executive-assistant', prompt: '[direct smoke] In 1 sentence, state your role and one thing you can do for ASAP.' },
  { id: 'developer', name: 'Ace', channelName: '💻-developer', prompt: '[direct smoke] In 1 sentence, name the primary frontend stack used by ASAP and one engineering task you can do.' },
  { id: 'qa', name: 'Max', channelName: '🧪-qa', prompt: '[direct smoke] In 1 sentence, name one high-value regression test for the ASAP app.' },
  { id: 'ux-reviewer', name: 'Sophie', channelName: '🎨-ux-reviewer', prompt: '[direct smoke] In 1 sentence, give one UX improvement principle for ASAP.' },
  { id: 'security-auditor', name: 'Kane', channelName: '🔒-security-auditor', prompt: '[direct smoke] In 1 sentence, give one important security risk for a marketplace app.' },
  { id: 'api-reviewer', name: 'Raj', channelName: '📡-api-reviewer', prompt: '[direct smoke] In 1 sentence, give one REST API quality rule you enforce.' },
  { id: 'dba', name: 'Elena', channelName: '🗄️-dba', prompt: '[direct smoke] In 1 sentence, name one database concern you would check first.' },
  { id: 'performance', name: 'Kai', channelName: '⚡-performance', prompt: '[direct smoke] In 1 sentence, name one likely performance bottleneck in a React Native web app.' },
  { id: 'devops', name: 'Jude', channelName: '🚀-devops', prompt: '[direct smoke] In 1 sentence, name the deploy platform and one infra task you can do.' },
  { id: 'copywriter', name: 'Liv', channelName: '✍️-copywriter', prompt: '[direct smoke] Write a 6-word product line for ASAP.' },
  { id: 'lawyer', name: 'Harper', channelName: '⚖️-lawyer', prompt: '[direct smoke] In 1 sentence, name one Australian legal issue relevant to ASAP.' },
  { id: 'ios-engineer', name: 'Mia', channelName: '🍎-ios-engineer', prompt: '[direct smoke] In 1 sentence, name one iOS-specific implementation concern for ASAP.' },
  { id: 'android-engineer', name: 'Leo', channelName: '🤖-android-engineer', prompt: '[direct smoke] In 1 sentence, name one Android-specific implementation concern for ASAP.' },
];

function snippetOf(message) {
  return (
    (message.content || '').slice(0, 280) ||
    (message.embeds && message.embeds[0] && (message.embeds[0].description || message.embeds[0].title) || '').slice(0, 280) ||
    '(empty response)'
  ).replace(/\s+/g, ' ').trim();
}

async function getGuild(client) {
  const guildId = process.env.DISCORD_GUILD_ID;
  if (!guildId) throw new Error('Missing DISCORD_GUILD_ID');
  const guild = await client.guilds.fetch(guildId);
  await guild.channels.fetch();
  return guild;
}

async function login(token) {
  if (!token) throw new Error('Missing Discord token');
  const client = new Client({ intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMessages, GatewayIntentBits.MessageContent] });
  await client.login(token);
  return client;
}

async function smokeDirect() {
  const timeoutMs = Number(process.env.DISCORD_TEST_TIMEOUT_MS || '30000');
  const client = await login(process.env.DISCORD_TEST_BOT_TOKEN);
  const guild = await getGuild(client);
  const results = [];

  for (const agent of AGENTS) {
    const channel = [...guild.channels.cache.values()].find((c) => c.type === ChannelType.GuildText && c.name === agent.channelName);
    if (!channel) {
      results.push({ name: agent.name, passed: false, snippet: 'Channel not found' });
      continue;
    }

    process.stdout.write('⏳  ' + agent.name + ' ... ');
    const sent = await channel.send(agent.prompt);

    const result = await new Promise((resolve) => {
      let done = false;
      const timer = setTimeout(() => {
        if (done) return;
        done = true;
        collector.stop('timeout');
        resolve({ passed: false, snippet: 'Timeout — no response' });
      }, timeoutMs);

      const collector = channel.createMessageCollector({ time: timeoutMs + 2000 });
      collector.on('collect', (msg) => {
        if (done) return;
        if (msg.id === sent.id) return;
        if (msg.createdTimestamp < sent.createdTimestamp) return;
        if (msg.author.id === client.user.id) return;
        if (!(msg.author.bot || msg.webhookId)) return;
        done = true;
        clearTimeout(timer);
        collector.stop('matched');
        resolve({ passed: true, snippet: snippetOf(msg) });
      });
      collector.on('end', (_, reason) => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        resolve({ passed: false, snippet: reason === 'timeout' ? 'Timeout — no response' : 'Collector ended without match' });
      });
    });

    results.push({ name: agent.name, ...result });
    process.stdout.write((result.passed ? '✅ PASS' : '❌ FAIL') + '\n');
    process.stdout.write('   → ' + result.snippet + '\n');
    await new Promise((r) => setTimeout(r, 1500));
  }

  const passed = results.filter((r) => r.passed).length;
  const failed = results.length - passed;
  console.log('\n══════════════════════════════════════');
  console.log('Direct agent results: ' + passed + ' passed, ' + failed + ' failed');
  console.log('══════════════════════════════════════');
  for (const r of results) {
    console.log((r.passed ? '✅ ' : '❌ ') + r.name);
  }
  await client.destroy();
  process.exit(failed > 0 ? 1 : 0);
}

async function sendGroupchat(message) {
  if (!message) throw new Error('Missing message body');
  const client = await login(process.env.DISCORD_TEST_BOT_TOKEN);
  const guild = await getGuild(client);
  const groupchatId = process.env.DISCORD_GROUPCHAT_ID;
  const channel = groupchatId
    ? guild.channels.cache.get(groupchatId)
    : [...guild.channels.cache.values()].find((c) => c.type === ChannelType.GuildText && c.name.includes('groupchat'));
  if (!channel) throw new Error('Groupchat channel not found');
  const sent = await channel.send(message);
  console.log('sent:' + sent.id);
  await client.destroy();
}

async function sendChannel(channelName, message) {
  if (!channelName) throw new Error('Missing channel name');
  if (!message) throw new Error('Missing message body');
  const client = await login(process.env.DISCORD_TEST_BOT_TOKEN);
  const guild = await getGuild(client);
  const channel = [...guild.channels.cache.values()].find(
    (c) => c.type === ChannelType.GuildText && c.name === channelName,
  );
  if (!channel) throw new Error('Channel not found: ' + channelName);
  const sent = await channel.send(message);
  console.log('sent:' + sent.id);
  await client.destroy();
}

async function recentMessages(limit) {
  const client = await login(process.env.DISCORD_TEST_BOT_TOKEN);
  const guild = await getGuild(client);
  const groupchatId = process.env.DISCORD_GROUPCHAT_ID;
  const channel = groupchatId
    ? guild.channels.cache.get(groupchatId)
    : [...guild.channels.cache.values()].find((c) => c.type === ChannelType.GuildText && c.name.includes('groupchat'));
  if (!channel) throw new Error('Groupchat channel not found');
  const msgs = await channel.messages.fetch({ limit });
  for (const msg of [...msgs.values()].reverse()) {
    const content = snippetOf(msg);
    console.log(new Date(msg.createdTimestamp).toISOString() + ' | ' + msg.author.username + ' | ' + content);
  }
  await client.destroy();
}

async function recentChannel(channelName, limit) {
  if (!channelName) throw new Error('Missing channel name');
  const client = await login(process.env.DISCORD_TEST_BOT_TOKEN);
  const guild = await getGuild(client);
  const channel = [...guild.channels.cache.values()].find(
    (c) => c.type === ChannelType.GuildText && c.name === channelName,
  );
  if (!channel) throw new Error('Channel not found: ' + channelName);
  const msgs = await channel.messages.fetch({ limit });
  for (const msg of [...msgs.values()].reverse()) {
    const content = snippetOf(msg);
    console.log(new Date(msg.createdTimestamp).toISOString() + ' | ' + msg.author.username + ' | ' + content);
  }
  await client.destroy();
}

async function main() {
  const mode = process.argv[2];
  if (mode === 'smoke-direct') return smokeDirect();
  if (mode === 'send-groupchat') return sendGroupchat(process.argv.slice(3).join(' '));
  if (mode === 'send-channel') return sendChannel(process.argv[3], process.argv.slice(4).join(' '));
  if (mode === 'recent') return recentMessages(Number(process.argv[3] || '40'));
  if (mode === 'recent-channel') return recentChannel(process.argv[3], Number(process.argv[4] || '30'));
  throw new Error('Usage: node asap-discord-ops.js <smoke-direct|send-groupchat|send-channel|recent|recent-channel> [args...]');
}

main().catch((err) => {
  console.error(err && err.stack || err);
  process.exit(1);
});
