from django.db import models
import unicodedata
from django.conf import settings
from apps.quran.services.text_normalizer import normalize_for_search


class Surah(models.Model):
    class RevelationPlace(models.TextChoices):
        MAKKAH = 'makkah', 'Makkah'
        MADINAH = 'madinah', 'Madinah'

    number = models.PositiveSmallIntegerField(unique=True)
    name_arabic = models.TextField()
    name_bangla = models.TextField(blank=True)
    meaning_bangla = models.TextField()
    name_english = models.TextField()
    total_ayah = models.PositiveIntegerField()
    revelation_place = models.CharField(
        max_length=10, choices=RevelationPlace.choices, blank=True
    )

    class Meta:
        db_table = 'surah'
        ordering = ['number']

    def __str__(self):
        return f'{self.number}. {self.name_english}'


class Ruku(models.Model):
    ruku_number = models.PositiveSmallIntegerField(unique=True)
    surah = models.ForeignKey(Surah, on_delete=models.CASCADE, related_name='rukus')
    surah_ruku_number = models.PositiveSmallIntegerField()
    first_verse_id = models.PositiveIntegerField()
    last_verse_id = models.PositiveIntegerField()
    verses_count = models.PositiveIntegerField()

    class Meta:
        db_table = 'ruku'
        ordering = ['ruku_number']

    def __str__(self):
        return f'Ruku {self.ruku_number} ({self.surah.name_english} R{self.surah_ruku_number})'


class Ayah(models.Model):
    class Status(models.TextChoices):
        DRAFT = 'draft', 'Draft'
        FINAL = 'final', 'Final'

    surah = models.ForeignKey(Surah, on_delete=models.CASCADE, related_name='ayahs')
    ruku = models.ForeignKey(
        Ruku, on_delete=models.SET_NULL, null=True, blank=True, related_name='ayahs'
    )
    ayah_number = models.PositiveIntegerField()
    verse_key = models.CharField(max_length=10, unique=True)
    arabic_text = models.TextField()
    translation_text = models.TextField(blank=True)
    notes = models.TextField(blank=True)
    status = models.CharField(
        max_length=10, choices=Status.choices, default=Status.DRAFT
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'ayah'
        ordering = ['surah__number', 'ayah_number']

    def __str__(self):
        return self.verse_key


class Word(models.Model):
    arabic_text = models.TextField(unique=True)
    normalized_text = models.TextField(blank=True, editable=False)
    is_meaning_final = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'word'

    def __str__(self):
        return self.arabic_text

    def save(self, *args, **kwargs):
        self.arabic_text = unicodedata.normalize('NFC', self.arabic_text)
        self.normalized_text = normalize_for_search(self.arabic_text)
        super().save(*args, **kwargs)


class WordMeaning(models.Model):
    word = models.ForeignKey(Word, on_delete=models.CASCADE, related_name='meanings')
    meaning_text = models.TextField()
    is_default = models.BooleanField(default=False)

    class Meta:
        db_table = 'word_meaning'

    def __str__(self):
        return self.meaning_text

    def save(self, *args, **kwargs):
        # First meaning ever added to a word becomes the default, and every
        # existing occurrence of that word (all unassigned at this point)
        # is backfilled to point at it.
        is_first_meaning = self._state.adding and not WordMeaning.objects.filter(
            word=self.word
        ).exists()
        if is_first_meaning:
            self.is_default = True

        super().save(*args, **kwargs)

        if is_first_meaning:
            WordOccurrence.objects.filter(word=self.word).update(meaning=self)


class WordOccurrence(models.Model):
    # Word-processor-style display formatting for this one occurrence's
    # Arabic text (Surah -> Ayah view). Per-occurrence on purpose: formatting
    # a word in one ayah never affects the same word elsewhere. Purely
    # presentational — never logged to ActivityLog.
    FONT_SIZES = [8, 9, 10, 11, 12, 14, 16, 18, 20, 22, 24, 26, 28, 36, 48, 72]  # pt, MS Word's list

    class HighlightColor(models.TextChoices):
        LIGHT_GRAY = 'E6E6E6', 'Light Gray'
        PALE_BLUE = 'CCEDFF', 'Pale Blue'
        CYAN = '00FFFF', 'Cyan'
        LIGHT_PINK = 'FECCFF', 'Light Pink'
        YELLOW = 'FFFF00', 'Yellow'
        GOLD = 'FFC000', 'Gold'
        ORANGE = 'ED7D31', 'Orange'
        LIME_GREEN = '99FF32', 'Lime Green'

    ayah = models.ForeignKey(Ayah, on_delete=models.CASCADE, related_name='word_occurrences')
    word = models.ForeignKey(Word, on_delete=models.CASCADE, related_name='occurrences')
    position = models.PositiveIntegerField()
    raw_text = models.TextField(blank=True)
    meaning = models.ForeignKey(
        WordMeaning,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='occurrences',
    )
    font_size = models.PositiveSmallIntegerField(
        null=True, blank=True, choices=[(s, str(s)) for s in FONT_SIZES]
    )  # null = page default
    is_bold = models.BooleanField(default=False)
    is_underlined = models.BooleanField(default=False)
    highlight_color = models.CharField(
        max_length=6, blank=True, default='', choices=HighlightColor.choices
    )  # '' = no highlight

    class Meta:
        db_table = 'word_occurrence'
        ordering = ['ayah', 'position']
        constraints = [
            models.UniqueConstraint(fields=['ayah', 'position'], name='unique_ayah_position'),
        ]

    def __str__(self):
        return f'{self.ayah.verse_key} #{self.position}'


class WordNote(models.Model):
    word = models.OneToOneField(Word, on_delete=models.CASCADE, related_name='note')
    root = models.TextField(blank=True)
    meaning_basra = models.TextField(blank=True)
    meaning_kufa = models.TextField(blank=True)
    meaning_baghdad = models.TextField(blank=True)
    pattern = models.TextField(blank=True)
    note_for_pattern = models.TextField(blank=True)
    grammatical_information = models.TextField(blank=True)
    derived_forms = models.JSONField(default=list, blank=True)
    notes = models.TextField(blank=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'word_note'

    def __str__(self):
        return f'Note for {self.word.arabic_text}'



class ActivityLog(models.Model):
    class ActionType(models.TextChoices):
        AYAH_TRANSLATED = 'ayah_translated', 'Ayah Translated'
        AYAH_UPDATED = 'ayah_updated', 'Ayah Updated'
        WORD_MEANING_ADDED = 'word_meaning_added', 'Word Meaning Added'
        WORD_MEANING_UPDATED = 'word_meaning_updated', 'Word Meaning Updated'

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='activity_logs')
    action_type = models.CharField(max_length=30, choices=ActionType.choices)
    ayah = models.ForeignKey(Ayah, on_delete=models.CASCADE, null=True, blank=True, related_name='activity_logs')
    word = models.ForeignKey(Word, on_delete=models.CASCADE, null=True, blank=True, related_name='activity_logs')
    # Orthogonal to action_type: a single Save can both edit content (ayah
    # translation/notes, or word meaning/note) AND mark the item Final in
    # the same request — these two flags let the Recent Activity feed say
    # exactly which of those happened, instead of guessing from action_type
    # alone (default=True on content_changed backfills existing rows
    # correctly, since finalize-without-content-change logging didn't exist
    # before these fields were added).
    content_changed = models.BooleanField(default=True)
    finalized = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        db_table = 'activity_log'
        ordering = ['-created_at']

    def __str__(self):
        if self.ayah_id:
            target = self.ayah.verse_key
        elif self.word_id:
            target = self.word.arabic_text
        else:
            target = '—'
        return f'{self.user} · {self.get_action_type_display()} · {target}'
