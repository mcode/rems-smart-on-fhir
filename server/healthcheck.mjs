try {
  const response = await fetch('http://127.0.0.1:4040/', { signal: AbortSignal.timeout(5000) });
  await response.body?.cancel();
  process.exitCode = response.ok ? 0 : 1;
} catch {
  process.exitCode = 1;
}
