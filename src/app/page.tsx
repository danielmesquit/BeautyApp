"use client";

import React, { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

interface Servico {
  id: string;
  setor: string;
  servico: string;
  valor_padrao: number;
}

interface Profissional {
  id: string;
  nome: string;
  comissao_padrao_pct: number;
}

const OPCOES_UPSELL = [
  {
    id: "kit-home-care",
    nome: "Kit Manutenção / Finalizador no Salão",
    descricao: "Leve ou reserve no dia do atendimento com condição especial.",
    acrescimo: 45,
  },
  {
    id: "tratamento-extra",
    nome: "Adicional de Hidratação / Finalização Express",
    descricao: "Potencializa o resultado no mesmo horário agendado.",
    acrescimo: 35,
  },
];

const HORARIOS_DISPONIVEIS = ["09:00", "10:30", "13:00", "14:30", "16:00", "17:30"];

export default function AgendamentoUpsellPage() {
  const [salaoId, setSalaoId] = useState<string>("");
  const [nomeSalao, setNomeSalao] = useState<string>("Zandell");
  const [servicos, setServicos] = useState<Servico[]>([]);
  const [profissionais, setProfissionais] = useState<Profissional[]>([]);
  // Fase 0: diagnóstico visível — antes, os erros das consultas eram
  // ignorados e qualquer falha (RLS, tabela errada, falta de dados)
  // aparecia só como lista vazia, sem nenhuma mensagem.
  const [carregando, setCarregando] = useState(true);
  const [erroCarregamento, setErroCarregamento] = useState("");

  // Etapa 1: dados do agendamento
  const [clienteNome, setClienteNome] = useState("");
  const [clienteTelefone, setClienteTelefone] = useState("");
  const [servicoSelecionado, setServicoSelecionado] = useState("");
  const [profissionalSelecionado, setProfissionalSelecionado] = useState("");
  // Data inicial (amanhã) definida no useEffect: usar Date.now() aqui
  // quebra o prerender do Next 16 ("unstable value in a Client Component")
  // e o `next build` falha. O valor inicial vazio é preenchido na montagem.
  const [dataAgendamento, setDataAgendamento] = useState("");
  const [horaAgendamento, setHoraAgendamento] = useState("09:00");

  // Etapa 2: upsell antes da confirmação
  const [etapa, setEtapa] = useState<"FORM" | "UPSELL" | "CONFIRMADO">("FORM");
  const [upsellSelecionado, setUpsellSelecionado] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [mensagemStatus, setMensagemStatus] = useState("");
  const [linkWhatsapp, setLinkWhatsapp] = useState("");

  async function carregarBase() {
    setCarregando(true);
    setErroCarregamento("");
    try {
      const { data: saloes, error: erroSaloes } = await supabase
        .from("saloes")
        .select("id, nome_salao")
        .limit(1);

      if (erroSaloes) {
        console.error("[Zandell] Erro ao buscar saloes:", erroSaloes);
        setErroCarregamento(
          `Erro de acesso ao Supabase ao buscar o salão (provável RLS sem política de leitura para anon, ou tabela/coluna inexistente): ${erroSaloes.message} (código ${erroSaloes.code ?? "?"})`,
        );
        return;
      }
      if (!saloes || saloes.length === 0) {
        console.warn("[Zandell] Nenhum salão encontrado: tabela saloes vazia.");
        setErroCarregamento(
          "Nenhum salão encontrado no Supabase — sem dados, não é erro de acesso. Rode o seed em supabase/fase0-rls-e-seed.sql no SQL Editor para criar o salão Stephanie Cabelos (dados de exemplo).",
        );
        return;
      }

      const atual = saloes[0];
      setSalaoId(atual.id);
      setNomeSalao(atual.nome_salao);

      const [
        { data: listaServs, error: erroServs },
        { data: listaProfs, error: erroProfs },
      ] = await Promise.all([
        supabase.from("servicos").select("id, setor, servico, valor_padrao").eq("salao_id", atual.id),
        supabase
          .from("profissionais")
          .select("id, nome, comissao_padrao_pct")
          .eq("salao_id", atual.id)
          .eq("ativo", true),
      ]);

      const problemas: string[] = [];

      if (erroServs) {
        console.error("[Zandell] Erro ao buscar servicos:", erroServs);
        problemas.push(
          `Erro de acesso ao Supabase ao buscar serviços (provável RLS sem política de leitura para anon): ${erroServs.message} (código ${erroServs.code ?? "?"})`,
        );
      } else if (!listaServs || listaServs.length === 0) {
        console.warn("[Zandell] Nenhum serviço cadastrado para este salão.");
        problemas.push(
          "Nenhum serviço cadastrado para este salão — sem dados, não é erro de acesso. Rode o seed em supabase/fase0-rls-e-seed.sql.",
        );
      } else {
        setServicos(listaServs);
        setServicoSelecionado(listaServs[0].servico);
      }

      if (erroProfs) {
        console.error("[Zandell] Erro ao buscar profissionais:", erroProfs);
        problemas.push(
          `Erro de acesso ao Supabase ao buscar profissionais (provável RLS sem política de leitura para anon): ${erroProfs.message} (código ${erroProfs.code ?? "?"})`,
        );
      } else if (!listaProfs || listaProfs.length === 0) {
        console.warn("[Zandell] Nenhum profissional ativo cadastrado para este salão.");
        problemas.push(
          "Nenhum profissional ativo cadastrado para este salão — sem dados, não é erro de acesso. Rode o seed em supabase/fase0-rls-e-seed.sql.",
        );
      } else {
        setProfissionais(listaProfs);
        setProfissionalSelecionado(listaProfs[0].nome);
      }

      if (problemas.length > 0) setErroCarregamento(problemas.join(" "));
    } catch (e) {
      const mensagem = e instanceof Error ? e.message : String(e);
      console.error("[Zandell] Falha ao conectar ao Supabase:", e);
      setErroCarregamento(
        `Falha ao conectar ao Supabase: ${mensagem}. Verifique o .env.local (NEXT_PUBLIC_SUPABASE_URL e NEXT_PUBLIC_SUPABASE_ANON_KEY) e se o projeto Supabase está no ar.`,
      );
    } finally {
      setCarregando(false);
    }
  }

  useEffect(() => {
    const amanha = new Date(Date.now() + 86400000);
    setDataAgendamento(amanha.toISOString().split("T")[0]);
    carregarBase();
  }, []);

  const servicoAtual = servicos.find((s) => s.servico === servicoSelecionado);
  const itemUpsellAtual = OPCOES_UPSELL.find((u) => u.id === upsellSelecionado) || null;
  const valorBase = Number(servicoAtual?.valor_padrao || 0);
  const valorTotal = valorBase + Number(itemUpsellAtual?.acrescimo || 0);

  function avancarParaUpsell(e: React.FormEvent) {
    e.preventDefault();
    setMensagemStatus("");
    if (!clienteNome.trim() || !clienteTelefone.trim()) {
      setMensagemStatus("Preencha nome e telefone para continuar.");
      return;
    }
    setEtapa("UPSELL");
  }

  async function confirmarAgendamento() {
    if (!salaoId) {
      setMensagemStatus("Salão não encontrado no Supabase. Verifique o script SQL e o .env.local.");
      return;
    }

    setSalvando(true);
    setMensagemStatus("");

    const dataHoraIso = new Date(`${dataAgendamento}T${horaAgendamento}:00`).toISOString();

    const { error } = await supabase.from("agendamentos").insert([
      {
        salao_id: salaoId,
        cliente_nome: clienteNome.trim().toUpperCase(),
        cliente_telefone: clienteTelefone.trim(),
        profissional_nome: profissionalSelecionado,
        servico_nome: servicoSelecionado,
        data_hora: dataHoraIso,
        oferta_upsell_aceita: Boolean(itemUpsellAtual),
        item_upsell: itemUpsellAtual ? itemUpsellAtual.nome : null,
        status: "PENDENTE",
      },
    ]);

    if (error) {
      setSalvando(false);
      setMensagemStatus(`Erro ao salvar agendamento: ${error.message}`);
      return;
    }

    const textoMensagem = `Olá ${clienteNome.trim()}! Seu agendamento de ${servicoSelecionado}${
      itemUpsellAtual ? ` + ${itemUpsellAtual.nome}` : ""
    } com ${profissionalSelecionado} no dia ${dataAgendamento} às ${horaAgendamento} na ${nomeSalao} foi registrado.`;

    try {
      const resp = await fetch("/api/whatsapp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          salao_id: salaoId,
          cliente_nome: clienteNome.trim(),
          telefone: clienteTelefone.trim(),
          mensagem: textoMensagem,
          tipo: "CONFIRMACAO",
        }),
      });
      const dadosZap = await resp.json();
      if (dadosZap?.linkDireto) {
        setLinkWhatsapp(dadosZap.linkDireto);
      }
    } catch {
      // Mantém o agendamento salvo mesmo se o envio de WhatsApp falhar em teste local
    }

    setSalvando(false);
    setEtapa("CONFIRMADO");
  }

  function reiniciarFluxo() {
    setClienteNome("");
    setClienteTelefone("");
    setUpsellSelecionado(null);
    setLinkWhatsapp("");
    setMensagemStatus("");
    setEtapa("FORM");
  }

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100 p-4 md:p-8">
      <div className="max-w-2xl mx-auto bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-6">
        <div className="border-b border-slate-800 pb-4 flex items-center justify-between gap-2">
          <div>
            <p className="text-xs uppercase tracking-wider text-emerald-400 font-semibold">
              {nomeSalao}
            </p>
            <h1 className="text-xl font-bold text-white">Agendamento & Oferta Extra</h1>
          </div>
          <span className="text-xs bg-slate-800 text-slate-300 px-3 py-1 rounded-full">
            {etapa === "FORM" ? "1. Horário" : etapa === "UPSELL" ? "2. Oferta Extra" : "3. Confirmado"}
          </span>
        </div>

        {mensagemStatus && (
          <div className="bg-amber-950/60 border border-amber-500/50 text-amber-200 text-sm p-3 rounded-lg">
            {mensagemStatus}
          </div>
        )}

        {carregando && (
          <div className="bg-slate-800/60 border border-slate-700 text-slate-300 text-sm p-3 rounded-lg">
            Carregando serviços e profissionais…
          </div>
        )}

        {erroCarregamento && (
          <div className="bg-red-950/60 border border-red-500/50 text-red-200 text-sm p-3 rounded-lg space-y-2">
            <p>{erroCarregamento}</p>
            <button
              type="button"
              onClick={carregarBase}
              className="text-xs text-red-100 underline hover:text-white"
            >
              Tentar novamente
            </button>
          </div>
        )}

        {etapa === "FORM" && (
          <form onSubmit={avancarParaUpsell} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs text-slate-400 mb-1">Nome da cliente</label>
                <input
                  type="text"
                  value={clienteNome}
                  onChange={(e) => setClienteNome(e.target.value)}
                  placeholder="Ex.: Mariana Souza"
                  className="w-full bg-slate-950 border border-slate-700 rounded-lg p-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">WhatsApp com DDD</label>
                <input
                  type="tel"
                  value={clienteTelefone}
                  onChange={(e) => setClienteTelefone(e.target.value)}
                  placeholder="Ex.: (85) 99999-9999"
                  className="w-full bg-slate-950 border border-slate-700 rounded-lg p-2.5 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs text-slate-400 mb-1">Serviço</label>
                <select
                  value={servicoSelecionado}
                  onChange={(e) => setServicoSelecionado(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-lg p-2.5 text-sm"
                >
                  {servicos.map((s) => (
                    <option key={s.id} value={s.servico}>
                      {s.servico} — R$ {Number(s.valor_padrao).toFixed(2)}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Profissional</label>
                <select
                  value={profissionalSelecionado}
                  onChange={(e) => setProfissionalSelecionado(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-lg p-2.5 text-sm"
                >
                  {profissionais.map((p) => (
                    <option key={p.id} value={p.nome}>
                      {p.nome}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs text-slate-400 mb-1">Data</label>
                <input
                  type="date"
                  value={dataAgendamento}
                  onChange={(e) => setDataAgendamento(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-lg p-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Horário</label>
                <select
                  value={horaAgendamento}
                  onChange={(e) => setHoraAgendamento(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-lg p-2.5 text-sm"
                >
                  {HORARIOS_DISPONIVEIS.map((h) => (
                    <option key={h} value={h}>
                      {h}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <button
              type="submit"
              className="w-full bg-emerald-600 hover:bg-emerald-500 text-white font-semibold py-3 rounded-xl transition"
            >
              Continuar para Oferta Extra
            </button>
          </form>
        )}

        {etapa === "UPSELL" && (
          <div className="space-y-4">
            <h2 className="text-base font-bold text-white">
              Deseja adicionar algo ao seu atendimento?
            </h2>

            <div className="space-y-3">
              {OPCOES_UPSELL.map((item) => {
                const ativo = upsellSelecionado === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setUpsellSelecionado(ativo ? null : item.id)}
                    className={`w-full text-left p-4 rounded-xl border transition ${
                      ativo
                        ? "bg-emerald-950/50 border-emerald-500"
                        : "bg-slate-950 border-slate-800 hover:border-slate-700"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-sm text-white">{item.nome}</span>
                      <span className="text-sm font-bold text-emerald-400">
                        + R$ {item.acrescimo.toFixed(2)}
                      </span>
                    </div>
                    <p className="text-xs text-slate-400 mt-1">{item.descricao}</p>
                  </button>
                );
              })}
            </div>

            <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-1 text-sm">
              <div className="flex justify-between text-slate-300">
                <span>Serviço ({servicoSelecionado})</span>
                <span>R$ {valorBase.toFixed(2)}</span>
              </div>
              {itemUpsellAtual && (
                <div className="flex justify-between text-emerald-400">
                  <span>Extra ({itemUpsellAtual.nome})</span>
                  <span>+ R$ {itemUpsellAtual.acrescimo.toFixed(2)}</span>
                </div>
              )}
              <div className="flex justify-between font-bold text-white pt-2 border-t border-slate-800">
                <span>Total estimado</span>
                <span>R$ {valorTotal.toFixed(2)}</span>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              <button
                type="button"
                onClick={() => setEtapa("FORM")}
                className="sm:w-1/3 bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold py-3 rounded-xl transition"
              >
                Voltar
              </button>
              <button
                type="button"
                disabled={salvando}
                onClick={confirmarAgendamento}
                className="sm:w-2/3 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white font-semibold py-3 rounded-xl transition"
              >
                {salvando ? "Confirmando..." : "Confirmar Agendamento"}
              </button>
            </div>
          </div>
        )}

        {etapa === "CONFIRMADO" && (
          <div className="space-y-4 text-center py-2">
            <h2 className="text-lg font-bold text-emerald-400">Agendamento Registrado</h2>
            <p className="text-sm text-slate-300">
              {clienteNome} • {dataAgendamento} às {horaAgendamento} com {profissionalSelecionado}
            </p>
            <p className="text-sm text-slate-400">
              Total estimado: <strong className="text-white">R$ {valorTotal.toFixed(2)}</strong>
            </p>

            {linkWhatsapp && (
              <a
                href={linkWhatsapp}
                target="_blank"
                rel="noreferrer"
                className="inline-block bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold px-4 py-2.5 rounded-xl"
              >
                Abrir mensagem no WhatsApp
              </a>
            )}

            <div>
              <button
                type="button"
                onClick={reiniciarFluxo}
                className="text-xs text-slate-400 hover:text-white underline"
              >
                Fazer novo agendamento
              </button>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}