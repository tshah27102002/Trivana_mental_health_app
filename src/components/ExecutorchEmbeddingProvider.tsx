/**
 * OnnxEmbeddingProvider
 * 
 * Initializes the ONNX-based MiniLM neural embedding service in the background.
 * Once the model is loaded, it registers the native embedding function with
 * SemanticEmbeddingService, upgrading it from TF-IDF to neural embeddings.
 */

import React, { useEffect, useRef } from 'react';
import onnxEmbeddingService from '../services/onnxEmbeddingService';
import embeddingService from '../services/semanticEmbeddingService';

interface Props {
    children: React.ReactNode;
}

const OnnxEmbeddingProvider: React.FC<Props> = ({ children }) => {
    const registeredRef = useRef(false);

    useEffect(() => {
        if (registeredRef.current) return;

        const initModel = async () => {
            try {
                console.log('🧠 Starting ONNX MiniLM model initialization...');
                await onnxEmbeddingService.initialize();

                if (onnxEmbeddingService.getIsReady() && !registeredRef.current) {
                    registeredRef.current = true;

                    // Register with the SemanticEmbeddingService
                    embeddingService.registerNativeEmbedder(async (text: string) => {
                        return await onnxEmbeddingService.generateEmbedding(text);
                    });
                }
            } catch (error: any) {
                console.warn('⚠️ ONNX embedding model failed to load:', error.message);
                console.log('📝 Continuing with TF-IDF fallback embeddings');
            }
        };

        initModel();
    }, []);

    return <>{children}</>;
};

export default OnnxEmbeddingProvider;
