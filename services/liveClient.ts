import { GoogleGenAI, LiveServerMessage, Modality } from "@google/genai";
import { pcmToAudioBuffer, createPcmBlob, base64ToUint8Array } from "../utils/audioUtils";
import { ConnectionState } from "../types";

interface LiveClientCallbacks {
  onConnectionStateChange: (state: ConnectionState) => void;
  onTranscription: (text: string, role: 'user' | 'model', isFinal: boolean) => void;
  onAudioData: (visualizerData: number) => void;
  onError: (error: string) => void;
}

export class LiveClient {
  private ai: GoogleGenAI;
  private model: string = 'gemini-2.5-flash-native-audio-preview-09-2025';
  private inputAudioContext: AudioContext | null = null;
  private outputAudioContext: AudioContext | null = null;
  private nextStartTime: number = 0;
  private sessionPromise: Promise<any> | null = null;
  private callbacks: LiveClientCallbacks;
  private mediaStream: MediaStream | null = null;
  private processor: ScriptProcessorNode | null = null;
  private source: MediaStreamAudioSourceNode | null = null;
  private activeSources: Set<AudioBufferSourceNode> = new Set();
  
  // Transcription Buffers
  private currentInputTranscription = '';
  private currentOutputTranscription = '';

  constructor(callbacks: LiveClientCallbacks) {
    this.callbacks = callbacks;
    this.ai = new GoogleGenAI({ apiKey: process.env.API_KEY || '' });
  }

  public async connect() {
    try {
      this.callbacks.onConnectionStateChange(ConnectionState.CONNECTING);
      
      // Initialize Audio Contexts
      // Input: 16kHz for Gemini
      this.inputAudioContext = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
      // Output: 24kHz usually from Gemini Live
      this.outputAudioContext = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
      this.nextStartTime = this.outputAudioContext.currentTime;

      // Request Mic Access
      this.mediaStream = await navigator.mediaDevices.getUserMedia({ audio: true });

      // Start the Session
      this.sessionPromise = this.ai.live.connect({
        model: this.model,
        callbacks: {
          onopen: this.handleOnOpen.bind(this),
          onmessage: this.handleOnMessage.bind(this),
          onclose: () => {
            this.callbacks.onConnectionStateChange(ConnectionState.DISCONNECTED);
          },
          onerror: (e) => {
            console.error(e);
            this.callbacks.onConnectionStateChange(ConnectionState.ERROR);
            this.callbacks.onError("Connection error occurred.");
          }
        },
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: { prebuiltVoiceConfig: { voiceName: "Puck" } }
          },
          inputAudioTranscription: {}, 
          outputAudioTranscription: {}, 
          systemInstruction: "You are Murmur, a helpful, witty, and concise voice assistant. You answer quickly and clearly.",
        }
      });

    } catch (error) {
      console.error("Failed to connect:", error);
      this.callbacks.onConnectionStateChange(ConnectionState.ERROR);
      this.callbacks.onError(error instanceof Error ? error.message : "Unknown error");
    }
  }

  private handleOnOpen() {
    this.callbacks.onConnectionStateChange(ConnectionState.CONNECTED);
    this.startAudioInput();
  }

  private async handleOnMessage(message: LiveServerMessage) {
    // 1. Handle Audio Output
    const base64Audio = message.serverContent?.modelTurn?.parts?.[0]?.inlineData?.data;
    if (base64Audio && this.outputAudioContext) {
      const pcmData = base64ToUint8Array(base64Audio);
      
      // Calculate simplistic visualizer data (RMS) from first few bytes
      let sum = 0;
      for(let i=0; i < Math.min(pcmData.length, 100); i++) {
        sum += Math.abs(pcmData[i] - 128);
      }
      this.callbacks.onAudioData(sum / 100);

      const audioBuffer = await pcmToAudioBuffer(pcmData, this.outputAudioContext, 24000);
      this.queueAudioOutput(audioBuffer);
    }

    // 2. Handle Transcriptions
    const inputTx = message.serverContent?.inputTranscription;
    if (inputTx?.text) {
      this.currentInputTranscription += inputTx.text;
      this.callbacks.onTranscription(this.currentInputTranscription, 'user', false);
    }

    const outputTx = message.serverContent?.outputTranscription;
    if (outputTx?.text) {
      this.currentOutputTranscription += outputTx.text;
      this.callbacks.onTranscription(this.currentOutputTranscription, 'model', false);
    }

    // 3. Handle Turn Complete (Commit the transcriptions)
    if (message.serverContent?.turnComplete) {
      if (this.currentInputTranscription.trim()) {
         this.callbacks.onTranscription(this.currentInputTranscription, 'user', true);
         this.currentInputTranscription = '';
      }
      if (this.currentOutputTranscription.trim()) {
         this.callbacks.onTranscription(this.currentOutputTranscription, 'model', true);
         this.currentOutputTranscription = '';
      }
    }

    // 4. Handle Interruption
    if (message.serverContent?.interrupted) {
      this.stopAllAudioOutput();
      this.currentOutputTranscription = ''; // Discard current streaming text
    }
  }

  private startAudioInput() {
    if (!this.inputAudioContext || !this.mediaStream) return;

    this.source = this.inputAudioContext.createMediaStreamSource(this.mediaStream);
    this.processor = this.inputAudioContext.createScriptProcessor(4096, 1, 1);

    this.processor.onaudioprocess = (e) => {
      if (!this.sessionPromise) return;
      
      const inputData = e.inputBuffer.getChannelData(0);
      const pcmBlob = createPcmBlob(inputData);
      
      // Calculate visualizer data for mic input
      let sum = 0;
      for(let i=0; i < inputData.length; i+=10) {
        sum += Math.abs(inputData[i]);
      }
      const avg = sum / (inputData.length / 10);
      this.callbacks.onAudioData(avg * 5); // Boost gain for visual

      this.sessionPromise.then(session => {
        session.sendRealtimeInput({ media: pcmBlob });
      });
    };

    this.source.connect(this.processor);
    this.processor.connect(this.inputAudioContext.destination);
  }

  private queueAudioOutput(buffer: AudioBuffer) {
    if (!this.outputAudioContext) return;

    // Ensure we schedule ahead
    this.nextStartTime = Math.max(this.nextStartTime, this.outputAudioContext.currentTime);

    const source = this.outputAudioContext.createBufferSource();
    source.buffer = buffer;
    source.connect(this.outputAudioContext.destination);
    
    source.start(this.nextStartTime);
    this.nextStartTime += buffer.duration;
    
    this.activeSources.add(source);
    source.onended = () => {
      this.activeSources.delete(source);
    };
  }

  private stopAllAudioOutput() {
    this.activeSources.forEach(source => {
      try { source.stop(); } catch(e) {}
    });
    this.activeSources.clear();
    if (this.outputAudioContext) {
      this.nextStartTime = this.outputAudioContext.currentTime;
    }
  }

  public async disconnect() {
    if (this.processor) {
      this.processor.disconnect();
      this.processor.onaudioprocess = null;
    }
    if (this.source) {
      this.source.disconnect();
    }
    if (this.mediaStream) {
      this.mediaStream.getTracks().forEach(track => track.stop());
    }
    
    this.stopAllAudioOutput();

    if (this.inputAudioContext) await this.inputAudioContext.close();
    if (this.outputAudioContext) await this.outputAudioContext.close();

    this.callbacks.onConnectionStateChange(ConnectionState.DISCONNECTED);
  }
}