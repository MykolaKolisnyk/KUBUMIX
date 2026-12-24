# Центр новин KUBUMIX

Новини зберігаються в `news.json`, а фотографії — у `assets/news/`. Для нової публікації завантажте фото в цю папку, додайте об'єкт у масив JSON і збережіть зміни в main. Головна показує найновішу опубліковану новину, `news.html` — усі публікації за датами, по три на сторінці. HTML, CSS і JavaScript змінювати не потрібно.

## Поля запису

- `id` — унікальний ідентифікатор; латинські літери, цифри, дефіс.
- `date` — дата публікації у форматі YYYY-MM-DD.
- `category` — `announcement` (оголошення), `update` (оновлення) або `news` (новина).
- `title`, `summary`, `body` — англійські назва, короткий опис і текст; абзаци розділяються `\n\n`.
- `cover` — шлях до повнорозмірної обкладинки.
- `thumbnail` — необов’язковий шлях до оптимізованої мініатюри для списку новин. Якщо її немає, використовується `cover`.
- `images` — список шляхів до додаткових фотографій.
- `translations` — переклади (за потреби): en, uk, cs, de, es, fr, id, it, pl, pt-BR, ro, tr. Якщо перекладу немає, використовується англійський текст.
- `published` — true для опублікованої новини, false для чернетки.

Підтримуються WebP, PNG, JPEG. Рекомендована обкладинка — 16:9. Додаткові фотографії можуть мати інші пропорції.

Приклад (чернетка, не реальна публікація):

```json
{
  "id": "example-update",
  "date": "YYYY-MM-DD",
  "category": "update",
  "title": "Update title",
  "summary": "A concise summary.",
  "body": "First paragraph.\n\nSecond paragraph.",
  "cover": "assets/news/example-cover.webp",
  "thumbnail": "assets/news/example-thumbnail.webp",
  "images": [
    "assets/news/example-photo.webp"
  ],
  "translations": {
    "uk": {
      "title": "Назва оновлення",
      "summary": "Короткий опис.",
      "body": "Перший абзац.\n\nДругий абзац."
    }
  },
  "published": false
}
```

Текст не містить HTML. Не додавайте приватні дані або паролі.

Likes and comments are stored separately in Supabase and are automatically linked to each published article by its `id`. Keep article IDs stable when editing a published article. No additional database changes are needed for a new news post.
