/** OR7Signature — assinatura discreta da OR7 DEV, com link para o portfólio quando configurado. */
export class OR7Signature {
  constructor(brand) { this.b = brand; this.node = document.getElementById('signature'); }

  apply() {
    const b = this.b, n = this.node;
    if (!n) return this;
    const mark = n.querySelector('.signature-mark');
    n.querySelector('.signature-full').textContent = b.disclaimer;
    n.querySelector('.signature-short').textContent = b.disclaimerShort;
    if (b.studioUrl && mark) {
      const a = document.createElement('a');
      a.href = b.studioUrl;
      a.target = '_blank';
      a.rel = 'noopener';
      a.className = 'signature-mark';
      a.textContent = b.studio;
      mark.replaceWith(a);
    } else if (mark) {
      mark.textContent = b.studio;
    }
    return this;
  }
}
