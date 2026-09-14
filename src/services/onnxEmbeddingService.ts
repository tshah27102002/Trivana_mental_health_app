/**
 * ONNX Runtime Embedding Service
 *
 * Runs MiniLM-L6-v2 (384d) neural embeddings on-device using onnxruntime-react-native.
 * Implements a pure-JS WordPiece tokenizer (no WASM/Expo dependency).
 *
 * Flow: text → WordPiece tokenize → ONNX inference → mean pooling → L2 normalize → 384d vector
 */

import { InferenceSession, Tensor } from 'onnxruntime-react-native';
import RNFS from 'react-native-fs';

const HF_MODEL = 'sentence-transformers/all-MiniLM-L6-v2';
const HF_BASE = `https://huggingface.co/${HF_MODEL}/resolve/main`;
const ONNX_MODEL_URL = `https://huggingface.co/Xenova/all-MiniLM-L6-v2/resolve/main/onnx/model_quantized.onnx`;
const VOCAB_URL = `${HF_BASE}/vocab.txt`;

const MODEL_DIR = `${RNFS.DocumentDirectoryPath}/onnx_models`;
const MODEL_PATH = `${MODEL_DIR}/minilm_q.onnx`;
const VOCAB_PATH = `${MODEL_DIR}/vocab.txt`;

// Special token IDs for BERT-style models
const CLS_TOKEN_ID = 101;  // [CLS]
const SEP_TOKEN_ID = 102;  // [SEP]
const UNK_TOKEN_ID = 100;  // [UNK]
const MAX_SEQ_LEN = 128;   // Good balance of speed vs context

class OnnxEmbeddingService {
    private session: InferenceSession | null = null;
    private vocab: Map<string, number> = new Map();
    private isReady = false;
    private initPromise: Promise<void> | null = null;

    async initialize(): Promise<void> {
        if (this.isReady) return;
        if (this.initPromise) return this.initPromise;
        this.initPromise = this._init();
        return this.initPromise;
    }

    private async _init(): Promise<void> {
        try {
            console.log('🧠 Initializing ONNX Embedding Service...');
            const startTime = Date.now();

            // Create model directory
            const dirExists = await RNFS.exists(MODEL_DIR);
            if (!dirExists) {
                await RNFS.mkdir(MODEL_DIR);
            }

            // Download vocab
            await this.downloadIfNeeded(VOCAB_URL, VOCAB_PATH, 'vocab.txt');
            await this.loadVocab();

            // Download ONNX model
            await this.downloadIfNeeded(ONNX_MODEL_URL, MODEL_PATH, 'MiniLM ONNX model');

            // Create inference session
            console.log('📦 Creating ONNX inference session...');
            this.session = await InferenceSession.create(MODEL_PATH, {
                executionProviders: ['cpu'],
                graphOptimizationLevel: 'all',
            });

            this.isReady = true;
            this.initPromise = null;
            const duration = Date.now() - startTime;
            console.log(`✅ ONNX Embedding Service ready in ${duration}ms`);
            console.log(`📊 Vocab size: ${this.vocab.size} | Model: MiniLM-L6-v2 (384d)`);
        } catch (error: any) {
            this.initPromise = null;
            console.error('❌ Failed to initialize ONNX Embedding Service:', error.message);
            throw error;
        }
    }

    private async downloadIfNeeded(url: string, localPath: string, label: string): Promise<void> {
        const exists = await RNFS.exists(localPath);
        if (exists) {
            console.log(`✅ ${label} already cached`);
            return;
        }

        console.log(`📥 Downloading ${label}...`);
        const result = await RNFS.downloadFile({
            fromUrl: url,
            toFile: localPath,
            progress: (res) => {
                if (res.contentLength > 0) {
                    const pct = ((res.bytesWritten / res.contentLength) * 100).toFixed(0);
                    if (Number(pct) % 20 === 0) {
                        console.log(`  📥 ${label}: ${pct}%`);
                    }
                }
            },
        }).promise;

        if (result.statusCode !== 200) {
            throw new Error(`Failed to download ${label}: HTTP ${result.statusCode}`);
        }

        const size = (result.bytesWritten / (1024 * 1024)).toFixed(1);
        console.log(`✅ ${label} downloaded (${size}MB)`);
    }

    private async loadVocab(): Promise<void> {
        const content = await RNFS.readFile(VOCAB_PATH, 'utf8');
        const lines = content.split('\n');
        for (let i = 0; i < lines.length; i++) {
            const token = lines[i].trim();
            if (token.length > 0) {
                this.vocab.set(token, i);
            }
        }
        console.log(`📖 Loaded ${this.vocab.size} vocab entries`);
    }

    /**
     * Pure-JS WordPiece tokenizer for BERT-style models.
     * Matches the behavior of HuggingFace's BertTokenizer.
     */
    private tokenize(text: string): number[] {
        // Basic pre-processing: lowercase, strip accents, split on whitespace/punctuation
        const cleaned = text
            .toLowerCase()
            .replace(/[\u0300-\u036f]/g, '') // strip accents
            .replace(/[^\w\s'-]/g, ' $& ')   // space around punctuation
            .trim();

        const words = cleaned.split(/\s+/).filter(w => w.length > 0);
        const tokens: number[] = [CLS_TOKEN_ID];

        for (const word of words) {
            if (tokens.length >= MAX_SEQ_LEN - 1) break;

            // WordPiece: try to find the word in vocab, otherwise break into subwords
            const subTokens = this.wordPieceTokenize(word);
            for (const tid of subTokens) {
                if (tokens.length >= MAX_SEQ_LEN - 1) break;
                tokens.push(tid);
            }
        }

        tokens.push(SEP_TOKEN_ID);
        return tokens;
    }

    private wordPieceTokenize(word: string): number[] {
        // Check if the full word is in vocab
        if (this.vocab.has(word)) {
            return [this.vocab.get(word)!];
        }

        const subTokens: number[] = [];
        let start = 0;

        while (start < word.length) {
            let end = word.length;
            let found = false;

            while (start < end) {
                let substr = word.substring(start, end);
                if (start > 0) {
                    substr = '##' + substr;
                }

                if (this.vocab.has(substr)) {
                    subTokens.push(this.vocab.get(substr)!);
                    found = true;
                    break;
                }

                end--;
            }

            if (!found) {
                // Character not in vocab — use [UNK]
                subTokens.push(UNK_TOKEN_ID);
                start++;
            } else {
                start = end;
            }
        }

        return subTokens;
    }

    /**
     * Generate a 384-dimensional embedding using ONNX MiniLM-L6-v2.
     */
    async generateEmbedding(text: string): Promise<number[]> {
        if (!this.isReady || !this.session) {
            throw new Error('ONNX Embedding Service not initialized');
        }

        // Tokenize
        const tokenIds = this.tokenize(text);
        const seqLen = tokenIds.length;

        // Create input tensors
        const inputIds = new Tensor(
            'int64',
            BigInt64Array.from(tokenIds.map(id => BigInt(id))),
            [1, seqLen]
        );

        const attentionMask = new Tensor(
            'int64',
            BigInt64Array.from({ length: seqLen }, () => 1n),
            [1, seqLen]
        );

        const tokenTypeIds = new Tensor(
            'int64',
            BigInt64Array.from({ length: seqLen }, () => 0n),
            [1, seqLen]
        );

        // Run inference
        const feeds: Record<string, Tensor> = {
            input_ids: inputIds,
            attention_mask: attentionMask,
            token_type_ids: tokenTypeIds,
        };

        const outputs = await this.session.run(feeds);

        // Get the output: usually 'last_hidden_state' (shape: [1, seqLen, 384])
        const outputKey = Object.keys(outputs).find(k =>
            k === 'last_hidden_state' || k === 'token_embeddings' || k.includes('output')
        ) || Object.keys(outputs)[0];

        const output = outputs[outputKey];
        if (!output) {
            throw new Error('No output from ONNX model');
        }

        const data = output.data as Float32Array;
        const hiddenSize = output.dims[2] || 384;

        // Mean pooling across token dimension
        const embedding = new Float32Array(hiddenSize);
        for (let h = 0; h < hiddenSize; h++) {
            let sum = 0;
            for (let s = 0; s < seqLen; s++) {
                sum += data[s * hiddenSize + h];
            }
            embedding[h] = sum / seqLen;
        }

        // L2 normalize
        let norm = 0;
        for (let i = 0; i < hiddenSize; i++) {
            norm += embedding[i] * embedding[i];
        }
        norm = Math.sqrt(norm);
        if (norm > 0) {
            for (let i = 0; i < hiddenSize; i++) {
                embedding[i] /= norm;
            }
        }

        return Array.from(embedding);
    }

    getIsReady(): boolean {
        return this.isReady;
    }

    async release(): Promise<void> {
        if (this.session) {
            await this.session.release();
            this.session = null;
        }
        this.isReady = false;
    }
}

export default new OnnxEmbeddingService();
export { OnnxEmbeddingService };
