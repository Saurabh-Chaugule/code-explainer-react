// app/api/run/route.js

export async function POST(request) {
    const { language, code, stdin = "" } = await request.json();

    if (!language || !code) {
        return new Response(JSON.stringify({ output: 'Language and code must be provided.' }), { status: 400 });
    }

    try {
        const pistonResponse = await fetch('https://emkc.org/api/v2/piston/execute', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                language: language,
                version: '*',
                files: [{ content: code }],
                stdin: stdin,
            }),
        });

        const data = await pistonResponse.json();
        
        let output = '';
        if (data.run && data.run.stdout) {
            output += data.run.stdout;
        }
        if (data.run && data.run.stderr) {
            output += data.run.stderr;
        }
        if (!output && data.message) {
            output = data.message;
        }


        return new Response(JSON.stringify({ output: output || "(No output produced)" }), {
            headers: { 'Content-Type': 'application/json' },
        });

    } catch (error) {
        console.error('Error calling Piston API:', error);
        return new Response(JSON.stringify({ output: 'Failed to execute code.' }), { status: 500 });
    }
}