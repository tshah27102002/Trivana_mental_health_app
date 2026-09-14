#!/bin/bash

echo "🤖 Installing Ollama for Enhanced AI Responses"
echo "============================================="
echo ""

# Check if running on supported OS
if [[ "$OSTYPE" == "linux-gnu"* ]]; then
    echo "📥 Installing Ollama on Linux..."
    curl -fsSL https://ollama.com/install.sh | sh
elif [[ "$OSTYPE" == "darwin"* ]]; then
    echo "📥 Installing Ollama on macOS..."
    if command -v brew >/dev/null 2>&1; then
        brew install ollama
    else
        echo "❌ Homebrew not found. Please install Homebrew first or download Ollama manually."
        echo "   Visit: https://ollama.com/download"
        exit 1
    fi
elif [[ "$OSTYPE" == "msys" ]]; then
    echo "🪟 Windows detected. Please download Ollama manually from:"
    echo "   https://ollama.com/download"
    echo "   After installation, run this script again."
    exit 1
else
    echo "❌ Unsupported OS. Please visit https://ollama.com/download"
    exit 1
fi

echo ""
echo "🚀 Starting Ollama service..."
ollama serve &
OLLAMA_PID=$!

echo "⏳ Waiting for Ollama to start..."
sleep 5

echo "📦 Downloading Llama 3.2 3B model..."
echo "⏳ This may take 5-10 minutes depending on your internet connection..."
ollama pull llama3.2:3b

echo ""
echo "🧪 Testing the model..."
echo "User: Hello, how are you?"
echo "AI: $(ollama run llama3.2:3b 'Hello, how are you?' 2>/dev/null | head -n 1)"

echo ""
echo "🎉 Ollama installation complete!"
echo ""
echo "✅ Your chatbot now has AI-powered responses!"
echo "🔄 Restart your backend server to use the new AI:"
echo "   cd backend && npm run dev"
echo ""
echo "💡 The AI model will provide more natural, context-aware responses"
echo "   while still maintaining the same safety and mental health focus."