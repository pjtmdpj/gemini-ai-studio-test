import { pcmToAudioBuffer, float32ToInt16 } from "../utils/audioUtils";
import { ConnectionState } from "../types";

interface LiveClientCallbacks {
  onConnectionStateChange: (state: ConnectionState) => void;
  onTranscription: (text: string, role: 'user' | 'model', isFinal: boolean) => void;
  onAudioData: (visualizerData: number) => void;
  onError: (error: string) => void;
}

export class LiveClient {
  private inputAudioContext: AudioContext | null = null;
  private outputAudioContext: AudioContext | null = null;
  private nextStartTime: number = 0;
  private socket: WebSocket | null = null;
  private callbacks: LiveClientCallbacks;
  private mediaStream: MediaStream | null = null;
  private processor: ScriptProcessorNode | null = null;
  private source: MediaStreamAudioSourceNode | null = null;
  private activeSources: Set<AudioBufferSourceNode> = new Set();
  
  private currentInputTranscription = '';
  private currentOutputTranscription = '';

  constructor(callbacks: LiveClientCallbacks) {
    this.callbacks = callbacks;
  }

  public async connect() {
    try {
      this.callbacks.onConnectionStateChange(ConnectionState.CONNECTING);
      
      // Initialize Audio Contexts
      this.inputAudioContext = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
      this.outputAudioContext = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
      this.nextStartTime = this.outputAudioContext.currentTime;

      // Request Mic Access
      this.mediaStream = await navigator.mediaDevices.getUserMedia({ audio: true });

      // Connect to Backend WebSocket
      this.socket = new WebSocket('ws://localhost:8000/ws');
      this.socket.binaryType = 'arraybuffer';

      this.socket.onopen = () => {
        this.callbacks.onConnectionStateChange(ConnectionState.CONNECTED);
        this.startAudioInput();
      };

      this.socket.onmessage = async (event) => {
        if (event.data instanceof ArrayBuffer) {
           // Handle Audio Message
           this.handleAudioMessage(event.data);
        } else {
           // Handle Text/Control Message
           try {
             const msg = JSON.parse(event.data);
             this.handleControlMessage(msg);
           } catch (e) {
             console.error("Failed to parse JSON message", e);
           }
        }
      };

      this.socket.onclose = () => {
        this.callbacks.onConnectionStateChange(ConnectionState.DISCONNECTED);
      };

      this.socket.onerror = (e) => {
        console.error("WebSocket Error:", e);
        this.callbacks.onConnectionStateChange(ConnectionState.ERROR);
        this.callbacks.onError("Connection error occurred.");
      };

    } catch (error) {
      console.error("Failed to connect:", error);
      this.callbacks.onConnectionStateChange(ConnectionState.ERROR);
      this.callbacks.onError(error instanceof Error ? error.message : "Unknown error");
    }
  }

  private async handleAudioMessage(arrayBuffer: ArrayBuffer) {
    if (!this.outputAudioContext) return;

    // Visualizer data
    const uint8 = new Uint8Array(arrayBuffer);
    let sum = 0;
    // Simple RMS approx for visualizer
    for(let i=0; i < Math.min(uint8.length, 100); i++) {
        sum += Math.abs(uint8[i] - 128); 
    }
    this.callbacks.onAudioData(sum / 100);

    const audioBuffer = await pcmToAudioBuffer(arrayBuffer, this.outputAudioContext, 24000);
    this.queueAudioOutput(audioBuffer);
  }

  private handleControlMessage(msg: any) {
    if (msg.type === 'transcription') {
      if (msg.role === 'user') {
        this.currentInputTranscription += msg.text;
        this.callbacks.onTranscription(this.currentInputTranscription, 'user', msg.isFinal);
      } else if (msg.role === 'model') {
        this.currentOutputTranscription += msg.text;
        this.callbacks.onTranscription(this.currentOutputTranscription, 'model', msg.isFinal);
      }
    } else if (msg.type === 'turn_complete') {
       if (this.currentInputTranscription) {
           this.callbacks.onTranscription(this.currentInputTranscription, 'user', true);
           this.currentInputTranscription = '';
       }
       if (this.currentOutputTranscription) {
           this.callbacks.onTranscription(this.currentOutputTranscription, 'model', true);
           this.currentOutputTranscription = '';
       }
    } else if (msg.type === 'interrupted') {
      this.stopAllAudioOutput();
      this.currentOutputTranscription = '';
    }
  }

  private startAudioInput() {
    if (!this.inputAudioContext || !this.mediaStream) return;

    this.source = this.inputAudioContext.createMediaStreamSource(this.mediaStream);
    this.processor = this.inputAudioContext.createScriptProcessor(4096, 1, 1);

    this.processor.onaudioprocess = (e) => {
      if (!this.socket || this.socket.readyState !== WebSocket.OPEN) return;
      
      const inputData = e.inputBuffer.getChannelData(0);
      
      // Calculate visualizer
      let sum = 0;
      for(let i=0; i < inputData.length; i+=10) {
        sum += Math.abs(inputData[i]);
      }
      this.callbacks.onAudioData((sum / (inputData.length/10)) * 5);

      // Convert Float32 -> Int16 PCM -> Send as Binary
      const int16Data = float32ToInt16(inputData);
      this.socket.send(int16Data.buffer);
    };

    this.source.connect(this.processor);
    this.processor.connect(this.inputAudioContext.destination);
  }

  private queueAudioOutput(buffer: AudioBuffer) {
    if (!this.outputAudioContext) return;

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

    if (this.socket) {
        this.socket.close();
        this.socket = null;
    }

    if (this.inputAudioContext) await this.inputAudioContext.close();
    if (this.outputAudioContext) await this.outputAudioContext.close();

    this.callbacks.onConnectionStateChange(ConnectionState.DISCONNECTED);
  }
}
