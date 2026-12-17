fetch('http://127.0.0.1:4040/', { signal: AbortSignal.timeout(3000) })
  .then(response => {
    process.exitCode = response.ok ? 0 : 1;
    return response.body?.cancel();
  })
  .catch(() => {
    process.exitCode = 1;
  });
