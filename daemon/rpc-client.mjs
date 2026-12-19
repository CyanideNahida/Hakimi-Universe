// Share only outstanding requests. Completed results follow the caller's cache policy.
export function createRpcClient(request) {
  const pending = new Map();
  return function callRpc(method, body = {}, timeoutMs) {
    const key = JSON.stringify([body.cascadeId ?? body.conversationId ?? '', method]);
    if (pending.has(key)) return pending.get(key);
    const result = Promise.resolve()
      .then(() => request(method, body, timeoutMs))
      .finally(() => pending.delete(key));
    pending.set(key, result);
    return result;
  };
}
