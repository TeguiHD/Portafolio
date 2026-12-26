/**
 * Security Webhook & Alert System
 * 
 * Envía alertas de seguridad a múltiples destinos:
 * - Discord Webhook
 * - Slack Webhook
 * - Microsoft Teams
 * - Email (cuando esté configurado)
 * - Custom HTTP endpoint
 * 
 * @module security-alerts
 */

import 'server-only'
import { correoDeAviso } from '@/lib/correo-de-aviso'

// ============= CONFIGURATION =============

interface WebhookConfig {
    discordWebhook?: string
    slackWebhook?: string
    teamsWebhook?: string
    customWebhook?: string
    emailEndpoint?: string // Tu servidor de emails futuro
}

const config: WebhookConfig = {
    discordWebhook: process.env.DISCORD_SECURITY_WEBHOOK,
    slackWebhook: process.env.SLACK_SECURITY_WEBHOOK,
    teamsWebhook: process.env.TEAMS_SECURITY_WEBHOOK,
    customWebhook: process.env.CUSTOM_SECURITY_WEBHOOK,
    emailEndpoint: process.env.EMAIL_ALERT_ENDPOINT,
}

/** Lo que se espera a cada canal: un canal caído no puede dejar colgada la petición que dio el aviso. */
const ESPERA_MS = 5000

// ============= ALERT TYPES =============

export type AlertSeverity = 'critical' | 'high' | 'medium' | 'low' | 'info'

export interface SecurityAlert {
    severity: AlertSeverity
    type: string
    title: string
    description: string
    details: Record<string, unknown>
    timestamp: Date
    sourceIP?: string
    userId?: string
    requestPath?: string
}

// Colores por severidad
const SEVERITY_COLORS = {
    critical: 0xFF0000,  // Rojo
    high: 0xFF6600,      // Naranja
    medium: 0xFFCC00,    // Amarillo
    low: 0x00CCFF,       // Cyan
    info: 0x00FF00,      // Verde
}

const SEVERITY_EMOJI = {
    critical: '🚨',
    high: '⚠️',
    medium: '⚡',
    low: 'ℹ️',
    info: '✅',
}

// ============= DISCORD WEBHOOK =============

async function sendDiscordAlert(alert: SecurityAlert): Promise<boolean> {
    if (!config.discordWebhook) return false

    const embed = {
        title: `${SEVERITY_EMOJI[alert.severity]} ${alert.title}`,
        description: alert.description,
        color: SEVERITY_COLORS[alert.severity],
        fields: [
            {
                name: '📋 Tipo',
                value: alert.type,
                inline: true,
            },
            {
                name: '⏰ Fecha/Hora',
                value: alert.timestamp.toISOString(),
                inline: true,
            },
            ...(alert.sourceIP ? [{
                name: '🌐 IP Origen',
                value: `\`${alert.sourceIP}\``,
                inline: true,
            }] : []),
            ...(alert.userId ? [{
                name: '👤 Usuario',
                value: `\`${alert.userId}\``,
                inline: true,
            }] : []),
            ...(alert.requestPath ? [{
                name: '🔗 Ruta',
                value: `\`${alert.requestPath}\``,
                inline: true,
            }] : []),
            {
                name: '📊 Detalles',
                value: '```json\n' + JSON.stringify(alert.details, null, 2).slice(0, 1000) + '\n```',
                inline: false,
            },
        ],
        footer: {
            text: 'devnico.cl Security System',
        },
        timestamp: alert.timestamp.toISOString(),
    }

    try {
        const response = await fetch(config.discordWebhook, {
            method: 'POST',
            signal: AbortSignal.timeout(ESPERA_MS),
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                username: 'Security Alert',
                avatar_url: 'https://cdn-icons-png.flaticon.com/512/6195/6195699.png',
                embeds: [embed],
            }),
        })

        return response.ok
    } catch (error) {
        console.error('Discord webhook error:', error)
        return false
    }
}

// ============= SLACK WEBHOOK =============

async function sendSlackAlert(alert: SecurityAlert): Promise<boolean> {
    if (!config.slackWebhook) return false

    const payload = {
        text: `${SEVERITY_EMOJI[alert.severity]} *${alert.title}*`,
        attachments: [{
            color: `#${SEVERITY_COLORS[alert.severity].toString(16).padStart(6, '0')}`,
            blocks: [
                {
                    type: 'section',
                    text: {
                        type: 'mrkdwn',
                        text: alert.description,
                    },
                },
                {
                    type: 'section',
                    fields: [
                        { type: 'mrkdwn', text: `*Tipo:*\n${alert.type}` },
                        { type: 'mrkdwn', text: `*Severidad:*\n${alert.severity.toUpperCase()}` },
                        ...(alert.sourceIP ? [{ type: 'mrkdwn', text: `*IP:*\n\`${alert.sourceIP}\`` }] : []),
                        ...(alert.userId ? [{ type: 'mrkdwn', text: `*Usuario:*\n\`${alert.userId}\`` }] : []),
                    ],
                },
                {
                    type: 'context',
                    elements: [{
                        type: 'mrkdwn',
                        text: `📅 ${alert.timestamp.toISOString()}`,
                    }],
                },
            ],
        }],
    }

    try {
        const response = await fetch(config.slackWebhook, {
            method: 'POST',
            signal: AbortSignal.timeout(ESPERA_MS),
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
        })

        return response.ok
    } catch (error) {
        console.error('Slack webhook error:', error)
        return false
    }
}

// ============= MICROSOFT TEAMS WEBHOOK =============

async function sendTeamsAlert(alert: SecurityAlert): Promise<boolean> {
    if (!config.teamsWebhook) return false

    const hexColor = SEVERITY_COLORS[alert.severity].toString(16).padStart(6, '0')

    const payload = {
        '@type': 'MessageCard',
        '@context': 'http://schema.org/extensions',
        themeColor: hexColor,
        summary: alert.title,
        sections: [{
            activityTitle: `${SEVERITY_EMOJI[alert.severity]} ${alert.title}`,
            activitySubtitle: alert.timestamp.toISOString(),
            facts: [
                { name: 'Tipo', value: alert.type },
                { name: 'Severidad', value: alert.severity.toUpperCase() },
                ...(alert.sourceIP ? [{ name: 'IP Origen', value: alert.sourceIP }] : []),
                ...(alert.userId ? [{ name: 'Usuario', value: alert.userId }] : []),
                ...(alert.requestPath ? [{ name: 'Ruta', value: alert.requestPath }] : []),
            ],
            markdown: true,
            text: alert.description,
        }],
    }

    try {
        const response = await fetch(config.teamsWebhook, {
            method: 'POST',
            signal: AbortSignal.timeout(ESPERA_MS),
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
        })

        return response.ok
    } catch (error) {
        console.error('Teams webhook error:', error)
        return false
    }
}

// ============= CUSTOM WEBHOOK =============

async function sendCustomWebhook(alert: SecurityAlert): Promise<boolean> {
    if (!config.customWebhook) return false

    try {
        const response = await fetch(config.customWebhook, {
            method: 'POST',
            signal: AbortSignal.timeout(ESPERA_MS),
            headers: {
                'Content-Type': 'application/json',
                'X-Security-Alert': 'true',
                'X-Alert-Severity': alert.severity,
            },
            body: JSON.stringify(alert),
        })

        return response.ok
    } catch (error) {
        console.error('Custom webhook error:', error)
        return false
    }
}

// ============= EMAIL ALERT =============

async function sendEmailAlert(alert: SecurityAlert): Promise<boolean> {
    const correo = correoDeAviso(alert, process.env.SECURITY_EMAIL)
    if (!config.emailEndpoint || !correo) return false

    try {
        const response = await fetch(config.emailEndpoint, {
            method: 'POST',
            signal: AbortSignal.timeout(ESPERA_MS),
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(correo),
        })

        return response.ok
    } catch (error) {
        console.error('Email alert error:', error)
        return false
    }
}

// ============= MAIN ALERT FUNCTION =============

/**
 * Send security alert to all configured channels
 */
export async function sendSecurityAlert(alert: Omit<SecurityAlert, 'timestamp'>): Promise<{
    sent: string[]
    failed: string[]
}> {
    const fullAlert: SecurityAlert = {
        ...alert,
        timestamp: new Date(),
    }

    const results = await Promise.allSettled([
        sendDiscordAlert(fullAlert).then(ok => ({ channel: 'discord', ok })),
        sendSlackAlert(fullAlert).then(ok => ({ channel: 'slack', ok })),
        sendTeamsAlert(fullAlert).then(ok => ({ channel: 'teams', ok })),
        sendCustomWebhook(fullAlert).then(ok => ({ channel: 'custom', ok })),
        sendEmailAlert(fullAlert).then(ok => ({ channel: 'email', ok })),
    ])

    const sent: string[] = []
    const failed: string[] = []

    for (const result of results) {
        if (result.status === 'fulfilled' && result.value.ok) {
            sent.push(result.value.channel)
        } else if (result.status === 'fulfilled' && !result.value.ok) {
            // Channel not configured, skip silently
        } else if (result.status === 'rejected') {
            failed.push('unknown')
        }
    }

    return { sent, failed }
}
