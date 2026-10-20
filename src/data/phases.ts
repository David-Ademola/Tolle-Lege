/**
 * The six phases of the formation curriculum (Dominican_Lay_Formation_Curriculum.md,
 * "C. Multi-Year Sequence"), each with its primary texts.
 */
export type PhaseText = {
  /** Stable key for the user's ticks. */
  id: string;
  label: string;
  /** How much, or which part, as the curriculum gives it. */
  note?: string;
  /** Work titles a library book may carry; a book matches when its title and author have every word of one. */
  titles: string[];
};

export type Phase = { id: string; title: string; duration: string; description: string; texts: PhaseText[] };

export const phases: Phase[] = [
  {
    id: 'p0',
    title: 'Phase 0 · Orientation',
    duration: 'Months 1–3',
    description: 'Dei Verbum; how to read Scripture; Lectio Divina practice; the Catechism’s Prologue.',
    texts: [{ id: 'dei-verbum', label: 'Dei Verbum', note: 'complete', titles: ['Dei Verbum'] }],
  },
  {
    id: 'p1',
    title: 'Phase 1 · Scripture, philosophical grounding, Apostolic and Ante-Nicene Fathers',
    duration: 'Year 1',
    description:
      'An Old Testament survey (the Pentateuch read alongside Cyril of Alexandria’s Glaphyra; historical books, Job, selected prophets); the Gospels and Acts complete; the Apostolic Fathers; Kreeft’s logic, then Feser.',
    texts: [
      { id: 'bible', label: 'The Bible', note: 'about 40%', titles: ['Bible', 'Holy Bible'] },
      {
        id: 'glaphyra',
        label: 'Cyril of Alexandria, Glaphyra on the Pentateuch',
        note: 'complete, alongside Genesis–Deuteronomy',
        titles: ['Glaphyra'],
      },
      {
        id: 'apostolic-fathers',
        label: 'The Apostolic Fathers',
        note: 'complete, Holmes translation',
        titles: ['Apostolic Fathers'],
      },
      {
        id: 'justin-irenaeus',
        label: 'Justin Martyr and Irenaeus',
        note: 'excerpts, in Jurgens',
        titles: ['Faith of the Early Fathers', 'Justin Martyr', 'Irenaeus', 'Against Heresies'],
      },
    ],
  },
  {
    id: 'p2',
    title: 'Phase 2 · Trinity, Christology, Councils I–IV, Nicene and post-Nicene Fathers',
    duration: 'Year 2',
    description:
      'The Trinity and Christology units; Nicaea I, Constantinople I, Ephesus and Chalcedon; Athanasius, the Cappadocians and Cyril; Anselm after Christology; closing with Clarke, Bonaventure and Aquinas’s De Ente et Essentia.',
    texts: [
      { id: 'nicene-creed', label: 'The Nicene Creed', titles: ['Nicene Creed'] },
      { id: 'chalcedon', label: 'The Chalcedonian Definition', titles: ['Chalcedonian Definition', 'Chalcedon'] },
      {
        id: 'on-the-incarnation',
        label: 'Athanasius, On the Incarnation',
        note: 'complete',
        titles: ['On the Incarnation', 'De Incarnatione'],
      },
      {
        id: 'gregory-orations',
        label: 'Gregory of Nazianzus, Orations',
        note: 'complete',
        titles: ['Theological Orations', 'Gregory Nazianzen Orations', 'Gregory of Nazianzus Orations'],
      },
      {
        id: 'cyril-excerpts',
        label: 'Cyril of Alexandria',
        note: 'excerpts, in Jurgens',
        titles: ['Faith of the Early Fathers'],
      },
      {
        id: 'cur-deus-homo',
        label: 'Anselm, Cur Deus Homo',
        note: 'complete',
        titles: ['Cur Deus Homo', 'Why God Became Man'],
      },
      {
        id: 'itinerarium',
        label: 'Bonaventure, Itinerarium',
        note: 'complete',
        titles: ['Itinerarium', 'Journey of the Mind'],
      },
      {
        id: 'de-ente',
        label: 'Aquinas, De Ente et Essentia',
        note: 'complete, at the end of the phase',
        titles: ['De Ente et Essentia', 'On Being and Essence'],
      },
    ],
  },
  {
    id: 'p3',
    title: 'Phase 3 · Aquinas, the medieval Church, grace and eschatology',
    duration: 'Year 3',
    description:
      'Torrell’s biography; Aquinas’s Compendium as the bridge into selected questions of the Summa Theologiae and Summa contra Gentiles; medieval Church history; grace and eschatology; Dominican history with Catherine of Siena.',
    texts: [
      {
        id: 'summa-ia',
        label: 'Summa Theologiae, Ia',
        note: 'qq. 1–13 and 27–43, selective',
        titles: ['Summa Theologiae', 'Summa Theologica'],
      },
      {
        id: 'scg',
        label: 'Summa contra Gentiles, I–II',
        note: 'selected chapters',
        titles: ['Summa Contra Gentiles'],
      },
      {
        id: 'compendium-theology',
        label: 'Aquinas, Compendium of Theology',
        note: 'Part I, complete',
        titles: ['Compendium of Theology', 'Compendium Theologiae'],
      },
      { id: 'lateran-iv', label: 'Lateran IV, canon 1', titles: ['Lateran'] },
      {
        id: 'vidmar-medieval',
        label: 'Vidmar, The Catholic Church Through the Ages',
        note: 'the medieval chapters',
        titles: ['Catholic Church Through the Ages'],
      },
      {
        id: 'dialogue',
        label: 'Catherine of Siena, The Dialogue',
        note: 'complete, or substantially',
        titles: ['Dialogue Catherine', 'Dialogue of Divine Providence'],
      },
    ],
  },
  {
    id: 'p4',
    title: 'Phase 4 · Moral theology, Reformation, Catholic social teaching, the mystical tradition',
    duration: 'Year 4',
    description:
      'Part 3 of the Catechism; selected Prima Secundae and Secunda Secundae; Trent’s key decrees; Rerum Novarum and Laudato Si’; Reformation history; closing with Teresa of Ávila, John of the Cross and Garrigou-Lagrange.',
    texts: [
      {
        id: 'trent',
        label: 'Council of Trent, decrees on Justification, the Eucharist and Scripture',
        titles: ['Council of Trent', 'Canons and Decrees'],
      },
      { id: 'rerum-novarum', label: 'Rerum Novarum', titles: ['Rerum Novarum'] },
      { id: 'laudato-si', label: 'Laudato Si’', titles: ['Laudato'] },
      {
        id: 'interior-castle',
        label: 'Teresa of Ávila, The Interior Castle',
        titles: ['Interior Castle'],
      },
      {
        id: 'ascent',
        label: 'John of the Cross, The Ascent of Mount Carmel',
        titles: ['Ascent of Mount Carmel'],
      },
      { id: 'dark-night', label: 'John of the Cross, The Dark Night', titles: ['Dark Night'] },
    ],
  },
  {
    id: 'p5',
    title: 'Phase 5 · Sacraments, ecclesiology, canon law, Vatican I and II, dialogue, capstone',
    duration: 'Year 5',
    description:
      'Part 2 of the Catechism; selected Tertia Pars; Lumen Gentium, Sacrosanctum Concilium and Pastor Aeternus; selected canon law; ecumenism, interreligious dialogue and synodality; a closing personal synthesis.',
    texts: [
      { id: 'lumen-gentium', label: 'Lumen Gentium', titles: ['Lumen Gentium'] },
      { id: 'sacrosanctum', label: 'Sacrosanctum Concilium', titles: ['Sacrosanctum Concilium'] },
      { id: 'unitatis', label: 'Unitatis Redintegratio', titles: ['Unitatis Redintegratio'] },
      { id: 'nostra-aetate', label: 'Nostra Aetate', titles: ['Nostra Aetate'] },
      { id: 'canon-law', label: 'Code of Canon Law', note: 'selected canons', titles: ['Code of Canon Law'] },
      { id: 'pastor-aeternus', label: 'Vatican I, Pastor Aeternus', titles: ['Pastor Aeternus'] },
    ],
  },
];
