// app/api/explain/route.js

import { Groq } from 'groq-sdk';

const groq = new Groq({
    apiKey: process.env.GROQ_API_KEY
});

export async function POST(request) {
    const { code, language = 'English' } = await request.json();

    if (!code || !code.trim()) {
        return new Response(JSON.stringify({ error: 'Code cannot be empty.' }), { status: 400 });
    }

    try {
        const prompt = `
          You are an expert code explainer. Your user wants the explanation in ${language}.
          Analyze the following code snippet and provide a simple, plain-text explanation IN THE ${language} LANGUAGE.
          Do not use Markdown formatting.
          Your explanation must have three parts, with each heading IN ${language}:
          Summary:
          Breakdown:
          Improvements:
          Code to explain:
          \`\`\`
          ${code}
          \`\`\`
        `;

        const stream = await groq.chat.completions.create({
            messages: [{ role: 'user', content: prompt }],
            model: 'llama3-8b-8192',
            stream: true,
        });

        const readableStream = new ReadableStream({
            async start(controller) {
                for await (const chunk of stream) {
                    const text = chunk.choices[0]?.delta?.content || '';
                    controller.enqueue(new TextEncoder().encode(text));
                }
                controller.close();
            }
        });

        return new Response(readableStream, {
            headers: { 'Content-Type': 'text/plain; charset=utf-8' },
        });

    } catch (error) {
        console.error('Error calling Groq API:', error);
        return new Response(JSON.stringify({ error: 'Sorry, there was an error communicating with the AI.' }), { status: 500 });
    }
}