from django.db import migrations

from apps.quran.services.text_normalizer import normalize_for_search


def recompute(apps, schema_editor):
    """normalized_text switched from strip_diacritics() to the stricter
    normalize_for_search() (whole-word search needs every mark stripped and
    alif/yeh forms folded). Word.save() isn't called by migrations, so
    recompute it here for every existing word."""
    Word = apps.get_model('quran', 'Word')
    batch = []
    for word in Word.objects.only('id', 'arabic_text', 'normalized_text').iterator(chunk_size=2000):
        new_value = normalize_for_search(word.arabic_text)
        if new_value != word.normalized_text:
            word.normalized_text = new_value
            batch.append(word)
        if len(batch) >= 2000:
            Word.objects.bulk_update(batch, ['normalized_text'])
            batch = []
    if batch:
        Word.objects.bulk_update(batch, ['normalized_text'])


class Migration(migrations.Migration):
    dependencies = [
        ('quran', '0009_word_occurrence_formatting'),
    ]

    operations = [
        migrations.RunPython(recompute, migrations.RunPython.noop),
    ]
