const KAPSO_BASE_URL = 'https://api.kapso.ai/meta/whatsapp';

async function kapsoFetch(
  kapsoApiKey: string,
  path: string,
  body: Record<string, any>
): Promise<any> {
  const res = await fetch(`${KAPSO_BASE_URL}${path}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${kapsoApiKey}`,
    },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err?.error?.message || `Kapso HTTP ${res.status}`);
  }
  return res.json();
}

export async function sendText(
  kapsoApiKey: string,
  phoneNumberId: string,
  to: string,
  body: string
): Promise<{ messageId?: string; error?: string }> {
  try {
    const result = await kapsoFetch(kapsoApiKey, `/v22.0/${phoneNumberId}/messages`, {
      messaging_product: 'whatsapp',
      to,
      type: 'text',
      text: { body },
    });
    return { messageId: result?.messages?.[0]?.id };
  } catch (e: any) {
    return { error: e?.message || 'Failed to send message via Kapso' };
  }
}

export async function sendImage(
  kapsoApiKey: string,
  phoneNumberId: string,
  to: string,
  imageUrl: string,
  caption?: string
): Promise<{ messageId?: string; error?: string }> {
  try {
    const result = await kapsoFetch(kapsoApiKey, `/v22.0/${phoneNumberId}/messages`, {
      messaging_product: 'whatsapp',
      to,
      type: 'image',
      image: { link: imageUrl, caption },
    });
    return { messageId: result?.messages?.[0]?.id };
  } catch (e: any) {
    return { error: e?.message || 'Failed to send image via Kapso' };
  }
}

export async function markAsRead(
  kapsoApiKey: string,
  phoneNumberId: string,
  messageId: string
): Promise<void> {
  try {
    await kapsoFetch(kapsoApiKey, `/v22.0/${phoneNumberId}/messages`, {
      messaging_product: 'whatsapp',
      status: 'read',
      message_id: messageId,
    });
  } catch (e: any) {
    console.error('Failed to mark message as read via Kapso', e);
  }
}
