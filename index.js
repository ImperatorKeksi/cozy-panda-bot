/**
 * =============================================================================
 * PROJEKT:        Cozy Panda Bot — Discord TTS & Welcome Bot
 * DATEI:          index.js
 * BESCHREIBUNG:   Text-to-Speech (TTS) Voice-Queue und Panda-Begrüßungen.
 *
 * ENTWICKLER:     Imperator Keksi (Nico)
 * DISCORD-ID:     660922908427812885
 * GITHUB-REPO:    https://github.com/ImperatorKeksi/cozy-panda-bot
 * LIZENZ:         Open-Source (MIT)
 * =============================================================================
 */

const {
    Client,
    GatewayIntentBits,
    Partials,
    Events,
    REST,
    Routes,
    SlashCommandBuilder,
    PermissionFlagsBits,
    EmbedBuilder,
    AttachmentBuilder,
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle
} = require('discord.js');
const {
    joinVoiceChannel,
    createAudioPlayer,
    createAudioResource,
    AudioPlayerStatus,
    getVoiceConnection
} = require('@discordjs/voice');
const googleTTS = require('google-tts-api');
const fs = require('fs');
require('dotenv').config();

const DEV_DISCORD_ID = '660922908427812885';
const DEV_WEBSITE = 'https://guns.lol/imperatorkeksi';
const GITHUB_URL = (process.env.GITHUB_URL || 'https://github.com/ImperatorKeksi/cozy-panda-bot').trim();
const DEV_MOTTO = 'Wissen wächst, wenn man es teilt. 🍪';

const dataPath = './data.json';
let guildData = {};
if (fs.existsSync(dataPath)) {
    try {
        guildData = JSON.parse(fs.readFileSync(dataPath, 'utf8'));
    } catch(e) {}
}

function setSetupChannel(guildId, channelId) {
    guildData[guildId] = channelId;
    fs.writeFileSync(dataPath, JSON.stringify(guildData, null, 2));
}

function getSetupChannel(guildId) {
    return guildData[guildId];
}

const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildVoiceStates,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent,
        GatewayIntentBits.GuildMembers,
    ],
    partials: [Partials.Channel, Partials.Message],
});

// Store connection and player per guild
const connections = new Map();
const players = new Map();

// Register Slash Commands
const commands = [
    new SlashCommandBuilder()
        .setName('join')
        .setDescription('Lässt den Bot deinem aktuellen Sprachkanal beitreten.'),
    new SlashCommandBuilder()
        .setName('leave')
        .setDescription('Lässt den Bot den Sprachkanal verlassen.'),
    new SlashCommandBuilder()
        .setName('tts')
        .setDescription('Liest den angegebenen Text vor.')
        .addStringOption(option => 
            option.setName('text')
                .setDescription('Der Text, der vorgelesen werden soll')
                .setRequired(true)
        ),
    new SlashCommandBuilder()
        .setName('help')
        .setDescription('Zeigt Informationen und Hilfe zum Bot an.'),
    new SlashCommandBuilder()
        .setName('github')
        .setDescription('Zeigt den Open-Source Quellcode und das GitHub-Repository des Bots.'),
    new SlashCommandBuilder()
        .setName('source')
        .setDescription('Alias für /github – Quellcode-Link.'),
    new SlashCommandBuilder()
        .setName('setup')
        .setDescription('Legt den Kanal fest, in dem der Bot auf Nachrichten reagiert.')
        .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
        .addChannelOption(option => 
            option.setName('channel')
                .setDescription('Der Textkanal für den Bot')
                .setRequired(true)
        ),
    new SlashCommandBuilder()
        .setName('welcome-setup')
        .setDescription('Legt den Kanal für Begrüßungsnachrichten fest.')
        .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
        .addChannelOption(option => 
            option.setName('channel')
                .setDescription('Der Textkanal für neue User (Pandas)')
                .setRequired(true)
        ),
    new SlashCommandBuilder()
        .setName('welcome-button-add')
        .setDescription('Fügt der Begrüßungsnachricht einen klickbaren Kanal-Knopf hinzu.')
        .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
        .addStringOption(option => 
            option.setName('label')
                .setDescription('Der Text auf dem Knopf (z.B. "Zu den Regeln")')
                .setRequired(true)
        )
        .addChannelOption(option => 
            option.setName('channel')
                .setDescription('Der Kanal, zu dem der Knopf führen soll')
                .setRequired(true)
        )
        .addStringOption(option => 
            option.setName('emoji')
                .setDescription('Ein optionales Emoji für den Knopf (z.B. 📜 oder 🎮)')
                .setRequired(false)
        ),
    new SlashCommandBuilder()
        .setName('welcome-button-clear')
        .setDescription('Entfernt alle Knöpfe von der Begrüßungsnachricht.')
        .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
].map(command => command.toJSON());

client.once(Events.ClientReady, async (c) => {
    const guildNames = c.guilds.cache.map(g => `${g.name} (${g.id})`).join(', ') || 'keine';
    console.log(`Ready! Logged in as ${c.user.tag} (ID: ${c.user.id}) | Servers: ${guildNames}`);
    c.user.setActivity('TTS für Cozy Panda');

    try {
        console.log('Started refreshing application (/) commands.');
        const rest = new REST({ version: '10' }).setToken(process.env.DISCORD_TOKEN);
        await rest.put(
            Routes.applicationCommands(c.user.id),
            { body: commands },
        );
        console.log('Successfully reloaded application (/) commands.');
    } catch (error) {
        console.error('Error refreshing slash commands:', error);
    }
});

client.on(Events.InteractionCreate, async interaction => {
    if (!interaction.isChatInputCommand()) return;

    const { commandName } = interaction;
    const setupChannelId = getSetupChannel(interaction.guildId);

    // Blockiere Nutzer-Befehle in falschen Kanälen
    const userCommands = ['join', 'leave', 'tts', 'help'];
    if (userCommands.includes(commandName)) {
        if (!setupChannelId) {
            return interaction.reply({ 
                content: '🐼 **Huch!** Ich habe noch gar kein Zuhause auf diesem Server.\nEin Administrator muss mich erst mit `/setup` in einem Kanal einrichten! 🎋', 
                ephemeral: true 
            });
        }
        
        if (interaction.channelId !== setupChannelId) {
            return interaction.reply({ 
                content: `🐼 **Tut mir leid!**\nIch bin ein sehr gemütlicher Panda und antworte nur in meinem eigenen Zuhause.\nBitte besuche mich im Kanal <#${setupChannelId}>, um meine Befehle zu nutzen! 🎋✨`, 
                ephemeral: true 
            });
        }
    }

    if (commandName === 'join') {
        const voiceChannel = interaction.member?.voice.channel;
        if (!voiceChannel) {
            return interaction.reply({ content: 'Du musst in einem Sprachkanal sein, damit ich beitreten kann!', ephemeral: true });
        }

        try {
            const connection = joinVoiceChannel({
                channelId: voiceChannel.id,
                guildId: voiceChannel.guild.id,
                adapterCreator: voiceChannel.guild.voiceAdapterCreator,
            });

            if (!players.has(interaction.guildId)) {
                const player = createAudioPlayer();
                connection.subscribe(player);
                connections.set(interaction.guildId, connection);
                players.set(interaction.guildId, player);

                player.queue = [];
                player.isPlaying = false;

                player.on(AudioPlayerStatus.Idle, () => {
                    if (player.queue.length > 0) {
                        playNext(interaction.guildId);
                    } else {
                        player.isPlaying = false;
                    }
                });
            } else {
                // If we already have a player, just subscribe the connection
                const player = players.get(interaction.guildId);
                connection.subscribe(player);
                connections.set(interaction.guildId, connection);
            }

            await interaction.reply({ content: `Bin dem Sprachkanal **${voiceChannel.name}** beigetreten!` });
        } catch (error) {
            console.error(error);
            await interaction.reply({ content: 'Es gab einen Fehler beim Beitreten des Sprachkanals.', ephemeral: true });
        }
    }

    if (commandName === 'leave') {
        const connection = getVoiceConnection(interaction.guildId);
        if (connection) {
            connection.destroy();
            connections.delete(interaction.guildId);
            players.delete(interaction.guildId);
            await interaction.reply({ content: 'Ich habe den Sprachkanal verlassen.' });
        } else {
            await interaction.reply({ content: 'Ich bin in keinem Sprachkanal.', ephemeral: true });
        }
    }

    if (commandName === 'tts') {
        const textToSpeak = interaction.options.getString('text');
        const connection = getVoiceConnection(interaction.guildId);
        
        if (!connection) {
            return interaction.reply({ content: 'Ich bin in keinem Sprachkanal. Benutze zuerst `/join`.', ephemeral: true });
        }

        const username = interaction.member?.displayName || interaction.user.username;
        await interaction.reply({ content: `🗣️ **${username}** sagt: ${textToSpeak}` });
        
        setTimeout(() => {
            interaction.deleteReply().catch(console.error);
        }, 3000);

        handleTTSMessage(interaction.guildId, textToSpeak);
    }

    if (commandName === 'help') {
        const { EmbedBuilder, AttachmentBuilder } = require('discord.js');
        const thumbnail = new AttachmentBuilder('./thumbnail.png');
        const helpEmbed = new EmbedBuilder()
            .setTitle('🐼 Cozy Panda Bot - Hilfe')
            .setColor('#5865F2')
            .setDescription([
                'Dieser Bot ermöglicht **Text-to-Speech (TTS)** in Sprachkanälen. Er ist ideal für Personen, die nicht sprechen können oder möchten. 🎧',
                '',
                '### ✨ Funktionen',
                '> Nutze den Befehl `/join`, um mich in deinen Sprachkanal zu holen.',
                '> Sobald ich da bin, lese ich jede Textnachricht aus dem Setup-Kanal laut vor!',
                '> Alternativ kannst du auch den Befehl `/tts [Text]` nutzen, um direkt einen Text vorlesen zu lassen.',
                '',
                '### ⚠️ Wichtiger Hinweis',
                'Ich kann immer nur in **einem einzigen Sprachkanal gleichzeitig** auf dem Server aktiv sein.',
                '',
                '### 💻 Über das Projekt',
                'Dieser Bot wurde mit 💖 von <@660922908427812885> programmiert.',
                '- 📦 `/github` - Zeigt den Open-Source Quellcode auf GitHub'
            ].join('\n'))
            .setThumbnail('attachment://thumbnail.png')
            .setFooter({ text: 'Programmiert von Imperator Keksi • Cozy Vibes Only 🐼', iconURL: 'attachment://thumbnail.png' });

        await interaction.reply({ embeds: [helpEmbed], files: [thumbnail] });
    }

    if (commandName === 'github' || commandName === 'source') {
        await interaction.deferReply();
        const cleanRepoName = GITHUB_URL.replace('https://github.com/', '');
        const cleanWebName = DEV_WEBSITE.replace('https://', '');
        const thumbnail = new AttachmentBuilder('./thumbnail.png');

        const githubEmbed = new EmbedBuilder()
            .setTitle('📦 Open-Source Quellcode & GitHub Repository')
            .setColor('#5865F2')
            .setDescription([
                'Der **Cozy Panda Bot (TTS & Welcome)** ist 100% transparent und quelloffen!',
                'Der vollständige Quellcode steht für die Community auf GitHub zur Einsicht bereit.',
                '',
                `🛠️ **Entwicklung:** Programmiert von <@${DEV_DISCORD_ID}>`,
                `📦 **Repository:** [${cleanRepoName}](${GITHUB_URL})`,
                `🌐 **Website:** [${cleanWebName}](${DEV_WEBSITE})`,
                '',
                `> *„${DEV_MOTTO}“*`
            ].join('\n'))
            .addFields(
                { name: '⚙️ Tech-Stack', value: '• Node.js v22\n• discord.js v14\n• @discordjs/voice & google-tts-api', inline: true },
                { name: '📜 Lizenz & Server', value: '• Open-Source (MIT)\n• Proxmox VE (LXC 111)\n• PM2', inline: true }
            )
            .setThumbnail('attachment://thumbnail.png')
            .setTimestamp()
            .setFooter({ text: 'Cozy Panda Open Source • Programmiert von @Imperator Keksi', iconURL: 'attachment://thumbnail.png' });

        const row = new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setLabel('GitHub Repository')
                .setURL(GITHUB_URL)
                .setStyle(ButtonStyle.Link)
                .setEmoji('📦'),
            new ButtonBuilder()
                .setLabel('Entwickler-Website')
                .setURL(DEV_WEBSITE)
                .setStyle(ButtonStyle.Link)
                .setEmoji('🌐')
        );

        await interaction.editReply({ embeds: [githubEmbed], files: [thumbnail], components: [row] });
    }

    if (commandName === 'setup') {
        const channel = interaction.options.getChannel('channel');
        
        setSetupChannel(interaction.guildId, channel.id);
        
        const { EmbedBuilder, AttachmentBuilder } = require('discord.js');
        const banner = new AttachmentBuilder('./banner.png');
        const thumbnail = new AttachmentBuilder('./thumbnail.png');
        
        const introEmbed = new EmbedBuilder()
            .setTitle('🐼 Willkommen beim Cozy Panda Bot!')
            .setColor('#5865F2')
            .setDescription([
                'Hallo! Ich bin der **Cozy Panda Bot**, liebevoll entwickelt von <@660922908427812885>.',
                'Mach es dir bequem! Meine Hauptaufgabe ist es, **Text in Sprache (TTS) umzuwandeln**.',
                'So können alle, die im Voice-Channel nicht sprechen möchten oder können, problemlos mitreden. 🎧💖',
                '',
                '### ✨ Wie funktioniere ich?',
                '> Sobald ich in einem Sprachkanal bin, lese ich **jede** Nachricht vor, die in diesen Textkanal geschrieben wird.',
                '> ',
                '> 🧹 *Damit es hier immer schön ordentlich und übersichtlich bleibt, wird deine Textnachricht nach ca. **60 Sekunden** automatisch gelöscht!*',
                '',
                '### 🎮 Wichtige Befehle',
                '- `🎵 /join` - Holt mich in deinen aktuellen Sprachkanal',
                '- `👋 /leave` - Lässt mich den Sprachkanal wieder verlassen',
                '- `💬 /tts [Text]` - Liest einen speziellen Text vor',
                '- `❓ /help` - Zeigt dir die Hilfe an',
                '- `📦 /github` - Zeigt den Open-Source Quellcode auf GitHub',
                '',
                '⚠️ **WICHTIGER HINWEIS:**',
                'Ich reagiere **ausschließlich** in diesem speziellen Kanal auf eure Nachrichten!'
            ].join('\n'))
            .setThumbnail('attachment://thumbnail.png')
            .setImage('attachment://banner.png')
            .setFooter({ text: 'Programmiert von Imperator Keksi • Cozy Vibes Only 🐼', iconURL: 'attachment://thumbnail.png' });

        try {
            await channel.send({ embeds: [introEmbed], files: [banner, thumbnail] });
        } catch (e) {
            console.error('Konnte Intro-Nachricht nicht senden:', e);
        }
        
        await interaction.reply({ content: `✅ Setup erfolgreich! Der Bot reagiert jetzt nur noch im Kanal ${channel}.`, ephemeral: true });
    }

    if (commandName === 'welcome-setup') {
        const channel = interaction.options.getChannel('channel');
        
        guildData[`welcome_${interaction.guildId}`] = channel.id;
        fs.writeFileSync(dataPath, JSON.stringify(guildData, null, 2));
        
        await interaction.reply({ content: `✅ Welcome-Setup erfolgreich! Neue Pandas werden jetzt gemütlich im Kanal ${channel} begrüßt.`, ephemeral: true });
    }

    if (commandName === 'welcome-button-add') {
        const label = interaction.options.getString('label');
        const channel = interaction.options.getChannel('channel');
        const emoji = interaction.options.getString('emoji');
        const key = `welcomeButtons_${interaction.guildId}`;
        
        if (!guildData[key]) guildData[key] = [];
        if (guildData[key].length >= 5) {
            return interaction.reply({ content: '❌ Du kannst maximal 5 Knöpfe hinzufügen (Discord-Limit)!', ephemeral: true });
        }
        
        guildData[key].push({ label, channelId: channel.id, emoji });
        fs.writeFileSync(dataPath, JSON.stringify(guildData, null, 2));
        
        const emojiStr = emoji ? emoji + ' ' : '';
        await interaction.reply({ content: `✅ Knopf "${emojiStr}${label}" -> ${channel} erfolgreich hinzugefügt!`, ephemeral: true });
    }

    if (commandName === 'welcome-button-clear') {
        const key = `welcomeButtons_${interaction.guildId}`;
        guildData[key] = [];
        fs.writeFileSync(dataPath, JSON.stringify(guildData, null, 2));
        await interaction.reply({ content: `✅ Alle Begrüßungs-Knöpfe wurden entfernt.`, ephemeral: true });
    }
});

// Also trigger on normal text messages if bot is in a VC
client.on(Events.MessageCreate, async (message) => {
    if (!message.guild) return;
    const setupChannelId = getSetupChannel(message.guild.id);

    // Automatisches Aufräumen im Setup-Kanal (alle Nachrichten nach 60 Sekunden löschen)
    if (setupChannelId && message.channel.id === setupChannelId) {
        const isSetupMessage = message.author.id === client.user.id && 
                               message.embeds.length > 0 && 
                               (message.embeds[0].title === '🐼 Willkommen beim Cozy Panda Bot!' || message.embeds[0].title === '🐼 Ein neuer Panda ist gelandet!');
        
        const isConfirmation = message.author.id === client.user.id && message.content.startsWith('✅ **');

        if (!isSetupMessage && !isConfirmation) {
            setTimeout(() => {
                message.delete().catch(() => {});
            }, 60000);
        }
    }

    if (message.author.bot) return;

    // Only process messages in the setup channel (if one is set)
    if (setupChannelId && message.channel.id !== setupChannelId) return;

    const connection = getVoiceConnection(message.guild.id);
    if (connection && !message.content.startsWith('/')) {
        const username = message.member?.displayName || message.author.username;
        
        // Confirmation message in setup channel
        if (setupChannelId && message.channel.id === setupChannelId) {
            message.channel.send(`✅ **${username}** hat gesagt: ${message.content}`).then(reply => {
                setTimeout(() => {
                    reply.delete().catch(console.error);
                }, 10000);
            }).catch(console.error);
        }

        handleTTSMessage(message.guild.id, message.content);
    }
});

async function handleTTSMessage(guildId, text) {
    const player = players.get(guildId);
    if (!player) return;

    // Aussprache korrigieren (z.B. Bot -> Bott)
    let spokenText = text.replace(/\bbot\b/gi, 'Bott');

    // Limit extreme lengths just in case
    const fullText = spokenText.substring(0, 1000);

    try {
        const urls = await googleTTS.getAllAudioUrls(fullText, {
            lang: 'de',
            slow: false,
            host: 'https://translate.google.com',
        });

        for (const item of urls) {
            player.queue.push(item.url);
        }

        if (!player.isPlaying) {
            playNext(guildId);
        }
    } catch (error) {
        console.error('TTS Error:', error);
    }
}

function playNext(guildId) {
    const player = players.get(guildId);
    if (!player || player.queue.length === 0) return;

    player.isPlaying = true;
    const url = player.queue.shift();

    try {
        const resource = createAudioResource(url);
        player.play(resource);
    } catch (error) {
        console.error('Audio Play Error:', error);
        player.isPlaying = false;
        playNext(guildId);
    }
}

// Welcome Message Event
client.on(Events.GuildMemberAdd, async (member) => {
    const channelId = guildData[`welcome_${member.guild.id}`];
    if (!channelId) return;

    const channel = member.guild.channels.cache.get(channelId);
    if (!channel) return;

    const { EmbedBuilder, AttachmentBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
    const banner = new AttachmentBuilder('./banner.png');

    const welcomeEmbed = new EmbedBuilder()
        .setTitle(`🐼 Ein neuer Panda ist gelandet!`)
        .setColor('#5865F2')
        .setDescription([
            `# 🎋 Herzlich willkommen!`,
            `Wir freuen uns riesig, dich auf dem Server zu haben, <@${member.id}>! 💖`,
            '',
            `Mach es dir bequem, entspann dich und schnapp dir einen frischen Bambus.`,
            `Wir hoffen, du hast eine tolle Zeit hier und fühlst dich schnell wie zu Hause!`,
            '',
            `> **Dein perfekter Start:**`,
            `> 📜 Lies dir am besten kurz unsere Regeln durch.`,
            `> 💬 Schau direkt mal im Chat vorbei und sag Hallo!`,
            '',
            `Viel Spaß auf dem Server! ✨`
        ].join('\n'))
        .setThumbnail(member.user.displayAvatarURL({ dynamic: true, size: 512 }))
        .setImage('attachment://banner.png')
        .setFooter({ text: 'Cozy Vibes Only 🐼', iconURL: client.user.displayAvatarURL() });

    const buttonsData = guildData[`welcomeButtons_${member.guild.id}`] || [];
    let components = [];

    if (buttonsData.length > 0) {
        const row = new ActionRowBuilder();
        buttonsData.forEach(btn => {
            const button = new ButtonBuilder()
                .setLabel(btn.label)
                .setStyle(ButtonStyle.Link)
                .setURL(`https://discord.com/channels/${member.guild.id}/${btn.channelId}`);
            
            if (btn.emoji) {
                button.setEmoji(btn.emoji);
            }
            row.addComponents(button);
        });
        components.push(row);
    }

    try {
        await channel.send({ 
            content: `Willkommen <@${member.id}>! 🎉`, 
            embeds: [welcomeEmbed], 
            files: [banner],
            components: components
        });
    } catch (e) {
        console.error('Konnte Begrüßungsnachricht nicht senden:', e);
    }
});

client.login(process.env.DISCORD_TOKEN);
