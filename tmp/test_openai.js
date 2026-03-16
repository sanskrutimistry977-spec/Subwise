const testImport = async () => {
  try {
    const openaiPkg = await import('openai');
    console.log('Keys of imported openai:', Object.keys(openaiPkg));
    console.log('openaiPkg.default type:', typeof openaiPkg.default);
    
    const OpenAI = openaiPkg.default;
    const client = new OpenAI({ apiKey: 'test' });
    console.log('Client created successfully');
  } catch (err) {
    console.error('Error in import test:', err);
  }
};

testImport();
