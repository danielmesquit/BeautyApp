import { NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';

export async function POST(req: Request) {
  try {
    const { salao_id, cliente_nome, telefone, mensagem, tipo } = await req.json();
    const foneLimpo = '55' + String(telefone || '').replace(/\D/g, '');
    const apiUrl = process.env.WHATSAPP_API_URL;
    let statusEnvio = 'SIMULADO_LOCAL';

    if (apiUrl && !apiUrl.includes('SUA_INSTANCIA')) {
      const resp = await fetch(apiUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(process.env.WHATSAPP_API_TOKEN
            ? { Authorization: `Bearer ${process.env.WHATSAPP_API_TOKEN}` }
            : {}),
        },
        body: JSON.stringify({ phone: foneLimpo, message: mensagem }),
      });
      statusEnvio = resp.ok ? 'ENVIADO_API' : 'ERRO_API';
    }

    await supabase.from('logs_whatsapp').insert([
      {
        salao_id,
        cliente_nome,
        telefone: foneLimpo,
        tipo,
        mensagem,
        status: statusEnvio,
      },
    ]);

    return NextResponse.json({
      sucesso: true,
      status: statusEnvio,
      linkDireto: `https://wa.me/${foneLimpo}?text=${encodeURIComponent(mensagem)}`,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Erro interno';
    return NextResponse.json({ sucesso: false, erro: message }, { status: 500 });
  }
}