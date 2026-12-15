// Hilfsfunktionen, die auch in der JS-only-Runtime funktionieren (nur setTimeout/Promise).

export function withTimeout(promise, ms, label = "Vorgang") {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(`${label}: Zeitüberschreitung nach ${ms} ms`)), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

/** Wandelt eine Office-Async-Methode (Callback-Stil) in ein Promise um. */
export function officeAsync(fn) {
  return new Promise((resolve, reject) => {
    fn((result) => {
      if (result.status === Office.AsyncResultStatus.Succeeded) resolve(result.value);
      else reject(result.error || new Error("Office-Aufruf fehlgeschlagen"));
    });
  });
}
