import { LIBELLE_ETAT } from "@/lib/paiement";
import { lignesFiche, type Reservation } from "@/lib/reservations";

/**
 * Export Excel de la fiche d'entrée (navigateur uniquement).
 *
 * Le fichier est fait pour être complété à la main le soir même : colonnes
 * « Arrivé », « Encaissé sur place » et « Mode » vides, « Reste à payer »
 * recalculé par Excel. Les réservations déjà réglées (en ligne ou au comptoir)
 * sont marquées « ✓ PAYÉ » et surlignées en vert. Mise en page prête à
 * imprimer : A4 paysage, une page en largeur, en-tête répété.
 */
export async function exporterFicheExcel(liste: Reservation[], titre: string) {
  const ExcelJS = (await import("exceljs")).default;
  const lignes = lignesFiche(liste);

  const classeur = new ExcelJS.Workbook();
  classeur.creator = "NOX — Gestion";
  classeur.created = new Date();
  const f = classeur.addWorksheet("Fiche d'entrée", {
    pageSetup: {
      paperSize: 9, // A4
      orientation: "landscape",
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
      margins: { left: 0.3, right: 0.3, top: 0.4, bottom: 0.4, header: 0.2, footer: 0.2 },
      printTitlesRow: "3:3",
    },
    headerFooter: { oddFooter: "&L&8NOX — fiche d'entrée&R&8Page &P / &N" },
    views: [{ state: "frozen", ySplit: 3 }],
  });

  const colonnes = [
    { titre: "Arrivé", largeur: 13 },
    { titre: "Nom", largeur: 26 },
    { titre: "Réf.", largeur: 11 },
    { titre: "Téléphone", largeur: 15 },
    { titre: "Entrées", largeur: 28 },
    { titre: "Pers.", largeur: 7 },
    { titre: "Bouteille(s)", largeur: 22 },
    { titre: "Paiement", largeur: 17 },
    { titre: "Total (€)", largeur: 10 },
    { titre: "Déjà payé (€)", largeur: 12 },
    { titre: "Détail", largeur: 20 },
    { titre: "Encaissé sur place (€)", largeur: 13 },
    { titre: "Mode", largeur: 10 },
    { titre: "Reste à payer (€)", largeur: 12 },
    { titre: "Règlement prévu", largeur: 24 },
    { titre: "Remarques", largeur: 30 },
  ];
  f.columns = colonnes.map((c) => ({ width: c.largeur }));
  const derniere = String.fromCharCode(64 + colonnes.length); // « P »

  // Titre + date d'édition
  f.mergeCells(`A1:${derniere}1`);
  f.getCell("A1").value = titre;
  f.getCell("A1").font = { name: "Calibri", size: 15, bold: true };
  f.mergeCells(`A2:${derniere}2`);
  f.getCell("A2").value = `Édité le ${new Date().toLocaleString("fr-FR", { dateStyle: "long", timeStyle: "short" })} · ${lignes.length} réservation(s), annulées exclues · triées par nom`;
  f.getCell("A2").font = { size: 10, italic: true, color: { argb: "FF6B645C" } };

  const bordure = { style: "thin" as const, color: { argb: "FFBFB6A8" } };
  const cadre = { top: bordure, left: bordure, bottom: bordure, right: bordure };

  const entete = f.getRow(3);
  entete.values = colonnes.map((c) => c.titre);
  entete.height = 30;
  entete.eachCell((c) => {
    c.font = { bold: true, color: { argb: "FFF3EDE1" } };
    c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF0C0A08" } };
    c.alignment = { vertical: "middle", horizontal: "center", wrapText: true };
    c.border = cadre;
  });

  const premiere = 4;
  lignes.forEach((l, i) => {
    const n = premiere + i;
    const paye = l.etat === "paye";
    const row = f.getRow(n);
    row.values = [
      l.arrivee ? `✓ ${l.arrivee}` : "",
      l.aConfirmer ? `${l.nom} (à confirmer)` : l.nom,
      l.reference,
      l.telephone,
      l.entrees,
      l.personnes,
      l.bouteilles,
      paye ? (l.enLigne >= l.total ? "✓ PAYÉ EN LIGNE" : "✓ PAYÉ") : LIBELLE_ETAT[l.etat],
      l.total,
      l.encaisse,
      l.detailEncaisse,
      null,
      "",
      { formula: `MAX(0,I${n}-J${n}-L${n})`, result: l.reste },
      l.reglementPrevu,
      l.note,
    ];
    row.eachCell({ includeEmpty: true }, (c, col) => {
      if (col > colonnes.length) return;
      c.border = cadre;
      c.alignment = { vertical: "middle", wrapText: col !== 1, horizontal: col === 1 || col === 6 ? "center" : undefined };
      if (paye) c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFE3F3E8" } };
      else if (i % 2 === 1) c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF7F4EE" } };
    });
    row.getCell(2).font = { bold: true };
    row.getCell(8).font = { bold: true, color: { argb: paye ? "FF1F7A4D" : l.etat === "partiel" ? "FF9A6B24" : "FF16130F" } };
    for (const col of [9, 10, 12, 14]) row.getCell(col).numFmt = '#,##0.00 "€"';
    row.getCell(14).font = { bold: true };
    // Listes déroulantes pour la saisie du soir.
    row.getCell(1).dataValidation = { type: "list", allowBlank: true, formulae: ['"✓"'] };
    row.getCell(13).dataValidation = { type: "list", allowBlank: true, formulae: ['"Carte,Espèces"'] };
  });

  // Totaux
  const fin = premiere + lignes.length - 1;
  const t = f.getRow(fin + 1);
  const somme = (col: string) => (lignes.length ? { formula: `SUM(${col}${premiere}:${col}${fin})` } : 0);
  t.getCell(2).value = "TOTAL";
  t.getCell(6).value = somme("F");
  t.getCell(9).value = somme("I");
  t.getCell(10).value = somme("J");
  t.getCell(12).value = somme("L");
  t.getCell(14).value = somme("N");
  t.eachCell({ includeEmpty: true }, (c, col) => {
    if (col > colonnes.length) return;
    c.font = { bold: true };
    c.border = { ...cadre, top: { style: "medium", color: { argb: "FF0C0A08" } } };
    c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF3E9D4" } };
    if ([9, 10, 12, 14].includes(col)) c.numFmt = '#,##0.00 "€"';
    if (col === 6) c.alignment = { horizontal: "center" };
  });

  const tampon = await classeur.xlsx.writeBuffer();
  const url = URL.createObjectURL(new Blob([tampon], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = `NOX - Fiche d'entrée - ${new Date().toLocaleDateString("fr-FR").replace(/\//g, "-")}.xlsx`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
