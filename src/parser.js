// Memo desenleri (frontend'in ürettikleriyle eşleşir):
//   İtiraf : düz metin
//   Yanıt  : RE:#<id>:yanıt metni   (id = yanıtlanan düğümün numarası; itiraf VEYA yanıt olabilir)
//
// Not: Her düğümün (itiraf/yanıt) benzersiz bir id'si vardır; bu yüzden bir yanıta da
// yanıt verilebilir (sınırsız derinlik).

const RE_REPLY = /^RE:#?(\d+):([\s\S]*)$/i;

export function parseMemo(memoRaw) {
  const memo = (memoRaw || '').trim();
  if (!memo) return { kind: 'empty' };

  const rep = memo.match(RE_REPLY);
  if (rep) {
    const parentId = parseInt(rep[1], 10);
    const text = rep[2].trim();
    if (!text) return { kind: 'empty' };
    return { kind: 'reply', parentId, text };
  }

  return { kind: 'confession', text: memo };
}
