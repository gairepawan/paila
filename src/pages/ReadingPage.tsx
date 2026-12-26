import React, { useState } from 'react';
import { BookOpen, Pencil, Plus, Star, Trash2 } from 'lucide-react';
import { Book } from '../types/paila';
import { usePaila } from '../store/usePailaStore';
import { Badge, EmptyState, Modal, ProgressBar, SectionHeader } from '../components/UI';
import { uid } from '../utils/dates';

export const ReadingPage: React.FC = () => {
  const { state, update, notify } = usePaila();
  const [shelf, setShelf] = useState<'all' | Book['status']>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Book | null>(null);

  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState('');
  const [genre, setGenre] = useState('Non-Fiction');
  const [status, setStatus] = useState<Book['status']>('reading');
  const [totalPages, setTotalPages] = useState(280);
  const [notes, setNotes] = useState('');

  const openEditBook = (b: Book) => {
    setEditing(b);
    setTitle(b.title);
    setAuthor(b.author);
    setGenre(b.genre);
    setStatus(b.status);
    setTotalPages(b.totalPages);
    setNotes(b.notes);
    setModalOpen(true);
  };

  const addBook = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    if (editing) {
      update('books', (prev) =>
        prev.map((b) =>
          b.id === editing.id
            ? {
                ...b,
                title: title.trim(),
                author: author.trim() || 'Unknown',
                genre,
                status,
                totalPages: Math.max(1, Number(totalPages) || 200),
                currentPage: status === 'finished' ? Math.max(1, Number(totalPages) || 200) : Math.min(b.currentPage, Math.max(1, Number(totalPages) || 200)),
                notes,
              }
            : b
        )
      );
      notify('Book updated');
    } else {
      update('books', (prev) => [
        {
          id: uid('bk'),
          title: title.trim(),
          author: author.trim() || 'Unknown',
          genre,
          status,
          currentPage: status === 'finished' ? totalPages : 0,
          totalPages: Math.max(1, Number(totalPages) || 200),
          rating: 0,
          notes,
        },
        ...prev,
      ]);
      notify('Book added to shelf');
    }
    setEditing(null);
    setTitle('');
    setAuthor('');
    setNotes('');
    setModalOpen(false);
  };

  const bumpPage = (id: string, delta: number) => {
    update('books', (prev) =>
      prev.map((b) => {
        if (b.id !== id) return b;
        const currentPage = Math.max(0, Math.min(b.totalPages, b.currentPage + delta));
        return {
          ...b,
          currentPage,
          status: currentPage >= b.totalPages ? 'finished' : b.status === 'want' && currentPage > 0 ? 'reading' : b.status,
        };
      })
    );
  };

  const setRating = (id: string, rating: number) => {
    update('books', (prev) => prev.map((b) => (b.id === id ? { ...b, rating } : b)));
  };

  const filtered = state.books.filter((b) => shelf === 'all' || b.status === shelf);

  return (
    <div className="space-y-5 animate-fade-up">
      <SectionHeader
        overline="Quiet Curiosity"
        title="Reading & Books"
        subtitle="Track what you’re reading, save what’s next, and keep key takeaways."
        action={
          <button type="button" onClick={() => setModalOpen(true)} className="paila-btn-primary">
            <Plus className="w-4 h-4" /> Add Book
          </button>
        }
      />

      <div className="flex gap-2 flex-wrap">
        {(
          [
            ['all', 'All Books'],
            ['reading', 'Reading'],
            ['want', 'Want to Read'],
            ['finished', 'Finished'],
          ] as const
        ).map(([k, label]) => (
          <button
            key={k}
            type="button"
            onClick={() => setShelf(k)}
            className={`px-4 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${
              shelf === k ? 'bg-[#2F5541] text-[#F8F7F2]' : 'bg-[#F1EFE6] text-[#5A7263] hover:bg-[#E7E4D8]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<BookOpen className="w-6 h-6" />}
          title="Shelf is empty"
          description="Add a book you’re reading or want to explore next."
          action={
            <button type="button" onClick={() => setModalOpen(true)} className="paila-btn-primary">
              <Plus className="w-4 h-4" /> Add Book
            </button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((b) => {
            const pct = b.totalPages ? Math.round((b.currentPage / b.totalPages) * 100) : 0;
            return (
              <div key={b.id} className="paila-card p-5 flex flex-col justify-between gap-3">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex gap-1.5 flex-wrap">
                      <Badge tone={b.status === 'finished' ? 'forest' : b.status === 'reading' ? 'water' : 'neutral'}>
                        {b.status === 'want' ? 'Want to Read' : b.status}
                      </Badge>
                      <Badge tone="sage">{b.genre}</Badge>
                    </div>
                    <div className="flex items-center gap-0.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEditBook(b)}
                        className="p-1 text-[#8A978F] hover:text-[#1E352B] cursor-pointer"
                        aria-label="Edit book"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const deleted = b;
                          update('books', (prev) => prev.filter((x) => x.id !== b.id));
                          notify(`Deleted "${deleted.title}"`, () => {
                            update('books', (prev) =>
                              prev.some((x) => x.id === deleted.id) ? prev : [deleted, ...prev]
                            );
                          });
                        }}
                        className="p-1 text-[#8A978F] hover:text-[#B45646] cursor-pointer"
                        aria-label="Delete book"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  <h3 className="text-base font-bold text-[#1E352B] mt-2">{b.title}</h3>
                  <div className="text-xs text-[#5A7263]">{b.author}</div>

                  {/* Star rating */}
                  <div className="flex items-center gap-0.5 mt-2">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setRating(b.id, n)}
                        className="cursor-pointer"
                        aria-label={`Rate ${n} stars`}
                      >
                        <Star
                          className={`w-4 h-4 ${
                            b.rating >= n ? 'fill-[#C98A3E] text-[#C98A3E]' : 'text-[#D6D3C6]'
                          }`}
                        />
                      </button>
                    ))}
                  </div>

                  {b.notes && (
                    <p className="text-xs text-[#5A7263] mt-2.5 leading-relaxed italic bg-[#F8F7F2] rounded-xl p-2.5 border border-[#ECEAE1]">
                      “{b.notes}”
                    </p>
                  )}
                </div>

                <div className="space-y-2">
                  <div className="flex justify-between text-xs">
                    <span className="text-[#5A7263] tabular-nums">
                      Page {b.currentPage} / {b.totalPages}
                    </span>
                    <span className="font-bold text-[#436C85] tabular-nums">{pct}%</span>
                  </div>
                  <ProgressBar value={pct} color="#436C85" />
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => bumpPage(b.id, 15)}
                      className="paila-btn-secondary !py-1 !text-xs flex-1"
                    >
                      +15 pages
                    </button>
                    <button
                      type="button"
                      onClick={() => bumpPage(b.id, 30)}
                      className="paila-btn-primary !py-1 !text-xs flex-1"
                    >
                      +30 pages
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setEditing(null);
        }}
        title={editing ? 'Edit Book' : 'Add Book'}
      >
        <form onSubmit={addBook} className="space-y-3.5">
          <div>
            <label className="paila-label">Title</label>
            <input className="paila-input" required value={title} onChange={(e) => setTitle(e.target.value)} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="paila-label">Author</label>
              <input className="paila-input" value={author} onChange={(e) => setAuthor(e.target.value)} />
            </div>
            <div>
              <label className="paila-label">Genre</label>
              <input className="paila-input" value={genre} onChange={(e) => setGenre(e.target.value)} />
            </div>
            <div>
              <label className="paila-label">Shelf</label>
              <select className="paila-input" value={status} onChange={(e) => setStatus(e.target.value as Book['status'])}>
                <option value="reading">Reading</option>
                <option value="want">Want to Read</option>
                <option value="finished">Finished</option>
              </select>
            </div>
            <div>
              <label className="paila-label">Total Pages</label>
              <input type="number" min={1} className="paila-input" value={totalPages} onChange={(e) => setTotalPages(Number(e.target.value))} />
            </div>
          </div>
          <div>
            <label className="paila-label">Takeaway / Note</label>
            <textarea className="paila-input min-h-[70px]" value={notes} onChange={(e) => setNotes(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setModalOpen(false)} className="paila-btn-secondary">Cancel</button>
            <button type="submit" className="paila-btn-primary">Add Book</button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
