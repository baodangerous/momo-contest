"use client";

import React, { useEffect, useRef, useState } from "react";
import { Mic, MicOff, Send, Sparkles, Wand2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { AIBadge } from "@/components/ui/StatusBadge";
import type { Order } from "@/types/khop";
import { CounterOrderCard } from "./CounterOrderCard";
import { playTone, speakVietnamese } from "./voice-utils";

const DEMO_WEBHOOK_KEY =
  process.env.NEXT_PUBLIC_DEMO_WEBHOOK_KEY || "momo-tinting-webhook-secret-2026";
const SAMPLE_VOICE_TEXT = "Bàn 3, hai tô tái, một trà đá";

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export function CounterGateView() {
  const [transcript, setTranscript] = useState("");
  const [listening, setListening] = useState(false);
  const [micError, setMicError] = useState<string | null>(null);
  const [isParsing, setIsParsing] = useState(false);
  const [activeOrder, setActiveOrder] = useState<Order | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(180);
  const [qrTamperAlert, setQrTamperAlert] = useState(false);
  const [lastTTS, setLastTTS] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);

  // 3-minute countdown anti-QR-tampering timer
  useEffect(() => {
    if (!activeOrder || activeOrder.status === "PAID" || qrTamperAlert) return;
    if (secondsLeft <= 0) {
      setQrTamperAlert(true);
      playTone("siren");
      speakVietnamese("Cảnh báo! Quá 3 phút chưa nhận tiền, kiểm tra mã QR!");
      return;
    }
    const timer = setInterval(() => {
      setSecondsLeft((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [activeOrder, secondsLeft, qrTamperAlert]);

  const parseVoiceOrder = async (text: string) => {
    if (!text.trim()) return;
    setIsParsing(true);
    setQrTamperAlert(false);
    setLastTTS(null);
    try {
      const res = await fetch("/api/parse-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ gateType: "COUNTER", maskedText: text }),
      });
      const data = await res.json();
      if (data.ok && Array.isArray(data.orders) && data.orders[0]) {
        setActiveOrder(data.orders[0]);
        setSecondsLeft(180);
      }
    } finally {
      setIsParsing(false);
    }
  };

  const toggleMic = () => {
    setMicError(null);
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionInstance;
      webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;

    if (!SpeechRec) {
      setMicError(
        "Trình duyệt không hỗ trợ Mic Web Speech. Bạn có thể gõ nhanh bên dưới hoặc bấm Nói mẫu."
      );
      return;
    }

    const rec = new SpeechRec();
    rec.lang = "vi-VN";
    rec.interimResults = false;
    rec.onresult = (event) => {
      const spoken = event.results[0]?.[0]?.transcript || "";
      setTranscript(spoken);
      setListening(false);
      if (spoken) parseVoiceOrder(spoken);
    };
    rec.onerror = () => {
      setListening(false);
      setMicError("Không nghe rõ hoặc chưa cấp quyền Mic. Hãy thử gõ tay hoặc bấm Nói mẫu.");
    };
    rec.onend = () => setListening(false);
    recognitionRef.current = rec;
    setListening(true);
    rec.start();
  };

  const handleSampleVoice = () => {
    setTranscript(SAMPLE_VOICE_TEXT);
    parseVoiceOrder(SAMPLE_VOICE_TEXT);
  };

  const triggerWebhookPayment = async (amount: number, actionKey: string) => {
    if (!activeOrder) return;
    setBusyAction(actionKey);
    setQrTamperAlert(false);
    try {
      // Reset paidAmount on backend by passing a fresh order if already paid/partial
      const targetOrder =
        activeOrder.paidAmount > 0
          ? { ...activeOrder, paidAmount: 0, status: "PENDING" as const }
          : activeOrder;
      if (activeOrder.paidAmount > 0) {
        await fetch("/api/orders", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ order: targetOrder }),
        });
      }

      const res = await fetch("/api/webhook/payment", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": DEMO_WEBHOOK_KEY,
        },
        body: JSON.stringify({
          provider: "MOMO",
          orderCode: targetOrder.orderCode,
          transferAmount: amount,
          content: `MOMO ${targetOrder.orderCode.replace("#", "")}`,
          senderName: "KHACH QUAY AN DANH",
        }),
      });
      const data = await res.json();
      if (data.ok && data.order) {
        setActiveOrder(data.order);
        const ttsMsg = String(data.ttsMessage || "");
        setLastTTS(ttsMsg);
        playTone(
          data.reconciliation.matchStatus === "SHORTFALL" ? "siren" : "success"
        );
        speakVietnamese(ttsMsg);
      }
    } finally {
      setBusyAction(null);
    }
  };

  const handleSimulateQRTamper = () => {
    setSecondsLeft(0);
    setQrTamperAlert(true);
    playTone("siren");
    const msg = `Cảnh báo! ${activeOrder?.buildingOrTable || "Bàn 3"} quá 3 phút chưa về tiền, nghi ngờ tráo mã QR!`;
    setLastTTS(msg);
    speakVietnamese(msg);
  };

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
      {/* Left: Voice Mic Input */}
      <div className="space-y-4 lg:col-span-5">
        <Card className="text-center">
          <div className="mb-3 flex justify-center">
            <AIBadge label="Cổng 2 • Nói đơn rảnh tay (Voice AI)" />
          </div>

          <button
            type="button"
            onClick={toggleMic}
            className={`mx-auto flex h-24 w-24 items-center justify-center rounded-full text-white shadow-lg transition-all cursor-pointer active:scale-95 ${
              listening
                ? "bg-[#EF4444] animate-pulse-danger"
                : "bg-[#A50064] hover:bg-[#8A0054] shadow-[#A50064]/30"
            }`}
          >
            {listening ? (
              <MicOff className="h-10 w-10" />
            ) : (
              <Mic className="h-10 w-10" />
            )}
          </button>

          <p className="mt-3 text-sm font-bold text-[#111827]">
            {listening ? "Đang nghe tiếng Việt..." : "Nhấn để nói đơn"}
          </p>

          <Button
            variant="ai"
            size="md"
            className="mt-3 w-full"
            loading={isParsing}
            icon={<Wand2 className="h-4 w-4" />}
            onClick={handleSampleVoice}
          >
            Nói mẫu: &ldquo;{SAMPLE_VOICE_TEXT}&rdquo;
          </Button>

          {micError && (
            <div className="mt-2.5 rounded-xl bg-amber-50 border border-amber-200 p-2.5 text-left text-xs text-amber-900">
              {micError}
            </div>
          )}

          {/* Manual Fallback Input */}
          <div className="mt-3 flex gap-2">
            <input
              value={transcript}
              onChange={(e) => setTranscript(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && parseVoiceOrder(transcript)}
              placeholder="Hoặc gõ nhanh: Bàn 5, 1 phở đặc biệt..."
              className="flex-1 rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-xs outline-none focus:border-[#A50064] focus:bg-white"
            />
            <Button
              variant="primary"
              size="sm"
              loading={isParsing}
              icon={<Send className="h-3.5 w-3.5" />}
              onClick={() => parseVoiceOrder(transcript)}
            >
              Tạo
            </Button>
          </div>
        </Card>
      </div>

      {/* Right: Active Counter Order & Audio Test Controls */}
      <div className="lg:col-span-7">
        {isParsing ? (
          <div className="h-72 animate-pulse rounded-2xl bg-slate-200/70" />
        ) : activeOrder ? (
          <CounterOrderCard
            order={activeOrder}
            secondsLeft={secondsLeft}
            qrTamperAlert={qrTamperAlert}
            lastTTS={lastTTS}
            busyAction={busyAction}
            onTestFullPayment={() =>
              triggerWebhookPayment(activeOrder.totalAmount, "FULL")
            }
            onTestShortfall={() => triggerWebhookPayment(15000, "SHORT")}
            onSimulateQRTamper={handleSimulateQRTamper}
          />
        ) : (
          <Card className="flex flex-col items-center justify-center py-14 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#EAF5FB] text-[#3F8FED] mb-3">
              <Sparkles className="h-6 w-6" />
            </div>
            <h3 className="text-sm font-bold text-[#111827]">
              Chưa có đơn tại quầy
            </h3>
            <p className="mt-1 max-w-xs text-xs text-[#6B7280]">
              Bấm nút Mic hoặc chọn <b>Nói mẫu</b> bên trái để AI bóc đơn theo
              menu và tạo VietQR động kèm Loa TTS.
            </p>
          </Card>
        )}
      </div>
    </div>
  );
}

