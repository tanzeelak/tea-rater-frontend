import React, { useState, useEffect } from "react";
import Login from "../components/Login";
import Navbar from "../components/Navbar";
import { getAllTeas, getUserRatings, getTastings, createTasting, addTeaToTasting, removeTeaFromTasting } from "../services/api";
import { Tea, Rating, TeaTasting } from "../types";

interface RatingWithTeaName extends Rating {
  tea_name: string;
}

interface TeaWithDisplay extends Tea {
  display: string;
}

interface TastingWithRatings extends TeaTasting {
  teas: TeaWithDisplay[];
  ratings: RatingWithTeaName[];
  avgRating: number;
  date: string | null;
}

const HTTP_NOT_FOUND = 404;
const HTTP_CONFLICT = 409;
const META_SEPARATOR = ' • ';

const teaCountLabel = (count: number): string => `${count} tea${count !== 1 ? 's' : ''}`;

// Step 2: Skip a missing date so the line never starts with a bare separator.
const joinMeta = (parts: (string | null)[]): string => parts.filter(part => part !== null).join(META_SEPARATOR);

const Home: React.FC = () => {
  const [token, setToken] = useState<string | null>(localStorage.getItem("authToken"));
  const userId = token ? Number(token.replace("user-", "")) : null;
  const [refreshTeas, setRefreshTeas] = useState(0);
  const [tastingsWithRatings, setTastingsWithRatings] = useState<TastingWithRatings[]>([]);
  const [allTeas, setAllTeas] = useState<TeaWithDisplay[]>([]);
  const [selectedTastingId, setSelectedTastingId] = useState<number | null>(null);
  const [showNewTasting, setShowNewTasting] = useState(false);
  const [ratingTea, setRatingTea] = useState<TeaWithDisplay | null>(null);
  const [editingRating, setEditingRating] = useState<RatingWithTeaName | null>(null);

  // Step 2: Look up the selected tasting by id so the detail view picks up fresh data after each change.
  const selectedTasting = tastingsWithRatings.find(tasting => tasting.id === selectedTastingId) ?? null;

  const handleTeaRegistered = () => {
    setRefreshTeas(prev => prev + 1);
  };

  // Combine tastings with their teas and associated ratings
  const createTastingsWithRatings = (
    tastings: TeaTasting[],
    allRatings: RatingWithTeaName[],
    teas: TeaWithDisplay[]
  ): TastingWithRatings[] => {
    const teasById = new Map(teas.map(tea => [tea.id, tea]));
    return tastings.map(tasting => {
      // Get ratings for this specific tasting
      const tastingRatings = allRatings.filter(rating => rating.tasting_id === tasting.id);

      const avgRating = tastingRatings.length > 0
        ? tastingRatings.reduce((sum, r) => sum + r.rating, 0) / tastingRatings.length
        : 0;

      return {
        id: tasting.id,
        name: tasting.name,
        tea_ids: tasting.tea_ids,
        // Step 1: A tasting's teas come from its saved tea_ids, so teas show before anyone rates them.
        teas: tasting.tea_ids.flatMap(teaId => teasById.get(teaId) ?? []),
        created_at: tasting.created_at,
        // Step 1: Use the saved creation date. Tastings made before created_at existed have no date to show.
        date: tasting.created_at ? new Date(tasting.created_at).toLocaleDateString() : null,
        ratings: tastingRatings,
        avgRating: Math.round(avgRating * 10) / 10
      };
    });
  };

  const fetchData = async () => {
    if (!userId) return;

    try {
      const [ratingsRes, allTeasRes, tastingsRes] = await Promise.all([
        getUserRatings(userId),
        getAllTeas(),
        getTastings()
      ]);

      const ratings = ratingsRes.data as RatingWithTeaName[];
      const tastings = tastingsRes.data as TeaTasting[];
      // The deployed GET /all-teas returns null instead of an empty list when no teas are registered.
      const teas = (allTeasRes.data ?? []) as TeaWithDisplay[];

      setTastingsWithRatings(createTastingsWithRatings(tastings, ratings, teas));
      setAllTeas(teas);
    } catch (error) {
      console.error('Error fetching data:', error);
    }
  };

  useEffect(() => {
    fetchData();
  }, [userId, refreshTeas]);

  const handleNewTastingComplete = (tastingId: number) => {
    setShowNewTasting(false);
    setSelectedTastingId(tastingId);
    setRefreshTeas(prev => prev + 1);
  };

  const handleTastingTeasChanged = () => {
    setRefreshTeas(prev => prev + 1);
  };

  const handleTeaRatingComplete = () => {
    setRatingTea(null);
    setRefreshTeas(prev => prev + 1);
    fetchData();
  };

  const handleRatingEditComplete = () => {
    setEditingRating(null);
    setRefreshTeas(prev => prev + 1);
    fetchData();
  };

  if (!token) {
    return <Login setToken={setToken} />;
  }

  if (editingRating) {
    return (
      <div>
        <Navbar setToken={setToken} userId={userId!} onTeaRegistered={handleTeaRegistered} />
        <div style={{ maxWidth: '1200px', margin: '0 auto', padding: '20px' }}>
          <button
            onClick={() => setEditingRating(null)}
            style={{
              marginBottom: '1rem',
              padding: '0.5rem 1rem',
              backgroundColor: '#6c757d',
              color: 'white',
              border: 'none',
              borderRadius: '8px',
              cursor: 'pointer'
            }}
          >
            ← Back to Tasting
          </button>
          <h2 style={{ marginBottom: '1rem', color: '#2d3748' }}>
            Edit Rating for {editingRating.tea_name}
          </h2>
          <TeaRatingCard
            tea={{
              id: editingRating.tea_id,
              tea_name: editingRating.tea_name,
              provider: '',
              display: editingRating.tea_name
            }}
            userId={userId!}
            editingRating={editingRating}
            onComplete={handleRatingEditComplete}
          />
        </div>
      </div>
    );
  }

  if (ratingTea) {
    return (
      <div>
        <Navbar setToken={setToken} userId={userId!} onTeaRegistered={handleTeaRegistered} />
        <div style={{ maxWidth: '1200px', margin: '0 auto', padding: '20px' }}>
          <button
            onClick={() => setRatingTea(null)}
            style={{
              marginBottom: '1rem',
              padding: '0.5rem 1rem',
              backgroundColor: '#6c757d',
              color: 'white',
              border: 'none',
              borderRadius: '8px',
              cursor: 'pointer'
            }}
          >
            ← Back to Tasting
          </button>
          <TeaRatingCard
            tea={ratingTea}
            userId={userId!}
            onComplete={handleTeaRatingComplete}
          />
        </div>
      </div>
    );
  }


  if (showNewTasting) {
    return (
      <div>
        <Navbar setToken={setToken} userId={userId!} onTeaRegistered={handleTeaRegistered} />
        <div style={{ maxWidth: '1200px', margin: '0 auto', padding: '20px' }}>
          <button
            onClick={() => setShowNewTasting(false)}
            style={{
              marginBottom: '1rem',
              padding: '0.5rem 1rem',
              backgroundColor: '#6c757d',
              color: 'white',
              border: 'none',
              borderRadius: '8px',
              cursor: 'pointer'
            }}
          >
            ← Back to Dashboard
          </button>
          <NewTastingCreator
            allTeas={allTeas}
            onComplete={handleNewTastingComplete}
          />
        </div>
      </div>
    );
  }

  if (selectedTasting) {
    return (
      <div>
        <Navbar setToken={setToken} userId={userId!} onTeaRegistered={handleTeaRegistered} />
        <div style={{ maxWidth: '1200px', margin: '0 auto', padding: '20px' }}>
          <button
            onClick={() => setSelectedTastingId(null)}
            style={{
              marginBottom: '1rem',
              padding: '0.5rem 1rem',
              backgroundColor: '#6c757d',
              color: 'white',
              border: 'none',
              borderRadius: '8px',
              cursor: 'pointer'
            }}
          >
            ← Back to Dashboard
          </button>
          <TastingDetailView
            tasting={selectedTasting}
            allTeas={allTeas}
            onRateTea={(tea) => setRatingTea(tea)}
            onEditRating={(rating) => setEditingRating(rating)}
            onTeasChanged={handleTastingTeasChanged}
          />
        </div>
      </div>
    );
  }

  return (
    <div>
      <Navbar setToken={setToken} userId={userId!} onTeaRegistered={handleTeaRegistered} />
      <div style={{ maxWidth: '1200px', margin: '0 auto', padding: '20px' }}>
        <h1 style={{ marginBottom: '2rem', color: '#2d3748' }}>Tea Tasting Dashboard</h1>

        {/* Past Tea Tastings Section */}
        <section style={{ marginBottom: '3rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
            <h2 style={{ margin: 0, color: '#4a5568' }}>Your Tea Tastings</h2>
            <button
              onClick={() => setShowNewTasting(true)}
              style={{
                backgroundColor: '#48bb78',
                color: 'white',
                border: 'none',
                padding: '0.75rem 1.5rem',
                borderRadius: '8px',
                fontWeight: 'bold',
                cursor: 'pointer'
              }}
            >
              + Create New Tasting
            </button>
          </div>
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(400px, 1fr))',
            gap: '1.5rem'
          }}>
            {tastingsWithRatings.map((tasting) => (
              <TastingCard
                key={tasting.id}
                tasting={tasting}
                onClick={() => setSelectedTastingId(tasting.id)}
              />
            ))}
            {tastingsWithRatings.length === 0 && (
              <p style={{ color: '#718096', fontStyle: 'italic' }}>
                No tea tastings yet. {allTeas.length > 0 ? 'Create your first tea tasting!' : 'Register some teas to get started.'}
              </p>
            )}
          </div>
        </section>

        {allTeas.length === 0 && tastingsWithRatings.length === 0 && (
          <section style={{
            textAlign: 'center',
            padding: '3rem',
            backgroundColor: '#f7fafc',
            borderRadius: '12px',
            border: '2px dashed #cbd5e0'
          }}>
            <h3 style={{ color: '#4a5568', marginBottom: '1rem' }}>Welcome to Tea Tasting!</h3>
            <p style={{ color: '#718096', marginBottom: '1.5rem' }}>
              Start by registering some teas using the navbar, then create your first tea tasting to rate multiple teas together.
            </p>
          </section>
        )}
      </div>
    </div>
  );
};

// Component for displaying a tea tasting card
const TastingCard: React.FC<{
  tasting: TastingWithRatings;
  onClick: () => void;
}> = ({ tasting, onClick }) => {
  const getRatingColor = (score: number) => {
    if (score >= 8) return '#48bb78';
    if (score >= 6) return '#ed8936';
    return '#f56565';
  };

  return (
    <div
      style={{
        backgroundColor: 'white',
        border: '1px solid #e2e8f0',
        borderRadius: '12px',
        padding: '1.5rem',
        boxShadow: '0 2px 4px rgba(0, 0, 0, 0.1)',
        cursor: 'pointer',
        transition: 'all 0.2s'
      }}
      onClick={onClick}
      onMouseEnter={(e) => {
        e.currentTarget.style.transform = 'translateY(-4px)';
        e.currentTarget.style.boxShadow = '0 8px 16px rgba(0, 0, 0, 0.15)';
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.transform = 'translateY(0)';
        e.currentTarget.style.boxShadow = '0 2px 4px rgba(0, 0, 0, 0.1)';
      }}
    >
      <div style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'flex-start',
        marginBottom: '1rem'
      }}>
        <div>
          <h3 style={{
            margin: '0 0 0.5rem 0',
            color: '#2d3748',
            fontSize: '1.4rem'
          }}>
            {tasting.name}
          </h3>
          <p style={{
            margin: 0,
            color: '#718096',
            fontSize: '0.875rem'
          }}>
            {joinMeta([tasting.date, teaCountLabel(tasting.teas.length)])}
          </p>
        </div>
        <div style={{
          backgroundColor: getRatingColor(tasting.avgRating),
          color: 'white',
          padding: '0.5rem 1rem',
          borderRadius: '25px',
          fontSize: '1.1rem',
          fontWeight: 'bold'
        }}>
          {tasting.avgRating}/10
        </div>
      </div>

      <div style={{ marginBottom: '1rem' }}>
        <p style={{
          color: '#4a5568',
          fontWeight: 'bold',
          marginBottom: '0.5rem',
          fontSize: '0.875rem'
        }}>
          Teas in this tasting:
        </p>
        <div style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: '0.5rem'
        }}>
          {tasting.teas.slice(0, 3).map((tea) => (
            <span
              key={tea.id}
              style={{
                backgroundColor: '#edf2f7',
                color: '#4a5568',
                padding: '0.25rem 0.75rem',
                borderRadius: '15px',
                fontSize: '0.75rem',
                fontWeight: '500'
              }}
            >
              {tea.display}
            </span>
          ))}
          {tasting.teas.length > 3 && (
            <span style={{
              color: '#718096',
              fontSize: '0.75rem',
              padding: '0.25rem 0.5rem'
            }}>
              +{tasting.teas.length - 3} more
            </span>
          )}
        </div>
      </div>

      <div style={{
        display: 'flex',
        justifyContent: 'space-between',
        fontSize: '0.75rem',
        color: '#a0aec0'
      }}>
        <span>Click to view details →</span>
      </div>
    </div>
  );
};

interface HttpError {
  response?: { status?: number };
}

const errorStatus = (error: unknown): number | undefined => {
  return (error as HttpError | undefined)?.response?.status;
};

const createTastingErrorMessage = (status?: number): string => {
  switch (status) {
    case HTTP_CONFLICT:
      return 'A tasting with this name already exists. Please choose a different name.';
    case HTTP_NOT_FOUND:
      return 'One of the selected teas no longer exists. Refresh and try again.';
    default:
      return 'Failed to create tasting. Please try again.';
  }
};

const addTeaErrorMessage = (status?: number): string => {
  switch (status) {
    case HTTP_NOT_FOUND:
      return 'That tasting or tea no longer exists. Refresh and try again.';
    default:
      return 'Failed to add tea. Please try again.';
  }
};

const secondaryButtonStyle: React.CSSProperties = {
  backgroundColor: 'white',
  color: '#c53030',
  border: '1px solid #feb2b2',
  padding: '0.5rem 1rem',
  borderRadius: '8px',
  fontSize: '0.875rem',
  cursor: 'pointer'
};

// Component for viewing tasting details
const TastingDetailView: React.FC<{
  tasting: TastingWithRatings;
  allTeas: TeaWithDisplay[];
  onRateTea: (tea: TeaWithDisplay) => void;
  onEditRating: (rating: RatingWithTeaName) => void;
  onTeasChanged: () => void;
}> = ({ tasting, allTeas, onRateTea, onEditRating, onTeasChanged }) => {
  const [teaIdToAdd, setTeaIdToAdd] = useState(0);
  const ratingsByTeaId = new Map(tasting.ratings.map(rating => [rating.tea_id, rating]));
  const ratedCount = tasting.teas.filter(tea => ratingsByTeaId.has(tea.id)).length;
  const teasToAdd = allTeas.filter(tea => !tasting.tea_ids.includes(tea.id));

  const handleAddTea = async () => {
    try {
      // Step 4: Add or remove a tea on a saved tasting, then refetch tastings.
      await addTeaToTasting({ tastingId: tasting.id, teaId: teaIdToAdd });
      setTeaIdToAdd(0);
      onTeasChanged();
    } catch (error) {
      console.error('Error adding tea to tasting:', error);
      alert(addTeaErrorMessage(errorStatus(error)));
    }
  };

  const handleRemoveTea = async (tea: TeaWithDisplay) => {
    if (!window.confirm(`Remove ${tea.display} from ${tasting.name}? Any ratings for it in this tasting are deleted too.`)) {
      return;
    }
    try {
      await removeTeaFromTasting({ tastingId: tasting.id, teaId: tea.id });
      onTeasChanged();
    } catch (error) {
      console.error('Error removing tea from tasting:', error);
      alert('Failed to remove tea. Please try again.');
    }
  };

  return (
    <div>
      <div style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: '2rem'
      }}>
        <div>
          <h1 style={{ margin: '0 0 0.5rem 0', color: '#2d3748' }}>{tasting.name}</h1>
          <p style={{ margin: 0, color: '#718096' }}>
            {joinMeta([tasting.date, teaCountLabel(tasting.teas.length), `${ratedCount} rated, ${tasting.teas.length - ratedCount} unrated`, `Avg: ${tasting.avgRating}/10`])}
          </p>
        </div>
      </div>

      <div style={{
        display: 'flex',
        gap: '1rem',
        alignItems: 'center',
        marginBottom: '2rem'
      }}>
        {teasToAdd.length > 0 ? (
          <>
            <select
              aria-label="Tea to add"
              value={teaIdToAdd}
              onChange={(e) => setTeaIdToAdd(Number(e.target.value))}
              style={{
                flex: 1,
                maxWidth: '400px',
                padding: '0.5rem',
                border: '1px solid #e2e8f0',
                borderRadius: '8px',
                fontSize: '1rem'
              }}
            >
              <option value={0}>Select a tea to add</option>
              {teasToAdd.map((tea) => (
                <option key={tea.id} value={tea.id}>{tea.display}</option>
              ))}
            </select>
            <button
              onClick={handleAddTea}
              disabled={teaIdToAdd === 0}
              style={{
                backgroundColor: teaIdToAdd === 0 ? '#cbd5e0' : '#48bb78',
                color: 'white',
                border: 'none',
                padding: '0.5rem 1.5rem',
                borderRadius: '8px',
                fontWeight: 'bold',
                cursor: teaIdToAdd === 0 ? 'not-allowed' : 'pointer'
              }}
            >
              Add Tea
            </button>
          </>
        ) : (
          <p style={{ margin: 0, color: '#718096' }}>
            Every registered tea is already in this tasting.
          </p>
        )}
      </div>

      {tasting.teas.length === 0 && (
        <p style={{ color: '#718096', fontStyle: 'italic' }}>
          No teas in this tasting yet. Add one above.
        </p>
      )}

      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
        gap: '1.5rem'
      }}>
        {tasting.teas.map((tea) => {
          const rating = ratingsByTeaId.get(tea.id);
          return (
            <div key={tea.id} style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              {rating ? (
                <RatedTeaCard
                  rating={rating}
                  onEdit={() => onEditRating(rating)}
                />
              ) : (
                <UnratedTeaCard
                  tea={tea}
                  onRate={() => onRateTea(tea)}
                />
              )}
              <button onClick={() => handleRemoveTea(tea)} style={secondaryButtonStyle}>
                Remove from tasting
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
};

// Component for creating a new tea tasting
const NewTastingCreator: React.FC<{
  allTeas: TeaWithDisplay[];
  onComplete: (tastingId: number) => void;
}> = ({ allTeas, onComplete }) => {
  const [selectedTeaIds, setSelectedTeaIds] = useState<number[]>([]);
  const [tastingName, setTastingName] = useState('');
  const selectedTeas = allTeas.filter(tea => selectedTeaIds.includes(tea.id));
  const canCreate = tastingName.trim() !== '';

  const toggleTea = (teaId: number) => {
    setSelectedTeaIds(prev => prev.includes(teaId) ? prev.filter(id => id !== teaId) : [...prev, teaId]);
  };

  const handleCreateTasting = async () => {
    try {
      // Step 3: Save the tasting and its teas in one request, then open the new tasting.
      const res = await createTasting({ name: tastingName.trim(), teaIds: selectedTeaIds });
      onComplete((res.data as TeaTasting).id);
    } catch (error) {
      console.error('Error creating tasting:', error);
      alert(createTastingErrorMessage(errorStatus(error)));
    }
  };

  return (
    <div style={{ maxWidth: '600px', margin: '0 auto' }}>
      <h2 style={{ marginBottom: '2rem', color: '#2d3748' }}>Create New Tea Tasting</h2>

      <div style={{ marginBottom: '2rem' }}>
        <label style={{
          display: 'block',
          marginBottom: '0.5rem',
          fontWeight: 'bold',
          color: '#4a5568'
        }}>
          Tasting Name:
        </label>
        <input
          type="text"
          value={tastingName}
          onChange={(e) => setTastingName(e.target.value)}
          placeholder="e.g., Saturday Morning Tasting"
          style={{
            width: '100%',
            padding: '0.75rem',
            border: '1px solid #e2e8f0',
            borderRadius: '8px',
            fontSize: '1rem'
          }}
        />
      </div>

      {allTeas.length > 0 && (
        <div style={{ marginBottom: '2rem' }}>
          <h3 style={{ marginBottom: '1rem', color: '#4a5568' }}>
            Selected Teas ({selectedTeas.length})
          </h3>
          <div style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: '0.5rem',
            marginBottom: '1rem'
          }}>
            {selectedTeas.map((tea) => (
              <span
                key={tea.id}
                style={{
                  backgroundColor: '#4299e1',
                  color: 'white',
                  padding: '0.5rem 1rem',
                  borderRadius: '20px',
                  fontSize: '0.875rem',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.5rem'
                }}
              >
                {tea.display}
                <button
                  onClick={() => toggleTea(tea.id)}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: 'white',
                    cursor: 'pointer',
                    fontSize: '1rem'
                  }}
                >
                  ×
                </button>
              </span>
            ))}
          </div>
        </div>
      )}

      {allTeas.length > 0 ? (
        <div style={{ marginBottom: '2rem' }}>
          <h3 style={{ marginBottom: '1rem', color: '#4a5568' }}>Available Teas</h3>
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(250px, 1fr))',
            gap: '1rem'
          }}>
            {allTeas.map((tea) => (
              <div
                key={tea.id}
                onClick={() => toggleTea(tea.id)}
                style={{
                  backgroundColor: selectedTeaIds.includes(tea.id) ? '#edf2f7' : 'white',
                  border: selectedTeaIds.includes(tea.id) ? '2px solid #4299e1' : '1px solid #e2e8f0',
                  borderRadius: '8px',
                  padding: '1rem',
                  cursor: 'pointer',
                  transition: 'all 0.2s'
                }}
              >
                <h4 style={{ margin: '0 0 0.25rem 0', color: '#2d3748' }}>
                  {tea.display}
                </h4>
                <p style={{ margin: 0, fontSize: '0.875rem', color: '#718096' }}>
                  {tea.provider}
                </p>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div style={{ marginBottom: '2rem', padding: '1rem', backgroundColor: '#f7fafc', borderRadius: '8px' }}>
          <p style={{ margin: 0, color: '#718096', textAlign: 'center' }}>
            No teas registered yet. You can create an empty tasting and add teas later.
          </p>
        </div>
      )}

      <button
        onClick={handleCreateTasting}
        disabled={!canCreate}
        style={{
          width: '100%',
          backgroundColor: canCreate ? '#48bb78' : '#cbd5e0',
          color: 'white',
          border: 'none',
          padding: '1rem',
          borderRadius: '8px',
          fontSize: '1.1rem',
          fontWeight: 'bold',
          cursor: canCreate ? 'pointer' : 'not-allowed'
        }}
      >
        Create Tasting with {selectedTeas.length} Tea{selectedTeas.length !== 1 ? 's' : ''}
      </button>
    </div>
  );
};


// Component for displaying an unrated tea
const UnratedTeaCard: React.FC<{
  tea: TeaWithDisplay;
  onRate: () => void;
}> = ({ tea, onRate }) => {
  return (
    <div
      style={{
        backgroundColor: 'white',
        border: '2px dashed #cbd5e0',
        borderRadius: '12px',
        padding: '1.5rem',
        textAlign: 'center',
        cursor: 'pointer',
        transition: 'all 0.2s'
      }}
      onClick={onRate}
      onMouseEnter={(e) => {
        e.currentTarget.style.borderColor = '#4299e1';
        e.currentTarget.style.backgroundColor = '#f7fafc';
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.borderColor = '#cbd5e0';
        e.currentTarget.style.backgroundColor = 'white';
      }}
    >
      <h3 style={{
        margin: '0 0 1rem 0',
        color: '#2d3748',
        fontSize: '1.25rem'
      }}>
        {tea.display}
      </h3>

      <p style={{
        color: '#718096',
        margin: '0 0 1.5rem 0',
        fontSize: '0.875rem'
      }}>
        Provider: {tea.provider}
      </p>

      <div style={{
        backgroundColor: '#edf2f7',
        color: '#4a5568',
        padding: '0.5rem 1rem',
        borderRadius: '20px',
        fontSize: '0.875rem',
        fontWeight: 'bold',
        marginBottom: '1rem'
      }}>
        Not Rated
      </div>

      <p style={{
        color: '#4299e1',
        fontSize: '0.875rem',
        fontWeight: 'bold',
        margin: 0
      }}>
        Click to Rate →
      </p>
    </div>
  );
};

// Component for displaying a rated tea
const RatedTeaCard: React.FC<{
  rating: RatingWithTeaName;
  onEdit?: () => void;
}> = ({ rating, onEdit }) => {
  const getRatingColor = (score: number) => {
    if (score >= 8) return '#48bb78';
    if (score >= 6) return '#ed8936';
    return '#f56565';
  };

  return (
    <div style={{
      backgroundColor: 'white',
      border: '1px solid #e2e8f0',
      borderRadius: '12px',
      padding: '1.5rem',
      boxShadow: '0 1px 3px rgba(0, 0, 0, 0.1)'
    }}>
      <div style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'flex-start',
        marginBottom: '1rem'
      }}>
        <h3 style={{
          margin: 0,
          color: '#2d3748',
          fontSize: '1.25rem'
        }}>
          {rating.tea_name}
        </h3>
        {onEdit && (
          <button
            onClick={onEdit}
            style={{
              backgroundColor: '#4299e1',
              color: 'white',
              border: 'none',
              padding: '0.25rem 0.75rem',
              borderRadius: '6px',
              fontSize: '0.75rem',
              fontWeight: 'bold',
              cursor: 'pointer',
              transition: 'background-color 0.2s'
            }}
            onMouseEnter={(e) => e.currentTarget.style.backgroundColor = '#3182ce'}
            onMouseLeave={(e) => e.currentTarget.style.backgroundColor = '#4299e1'}
          >
            Edit
          </button>
        )}
      </div>

      <div style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: '1rem'
      }}>
        <span style={{ fontWeight: 'bold', color: '#4a5568' }}>Overall Rating:</span>
        <span style={{
          backgroundColor: getRatingColor(rating.rating),
          color: 'white',
          padding: '0.25rem 0.75rem',
          borderRadius: '20px',
          fontSize: '1.1rem',
          fontWeight: 'bold'
        }}>
          {rating.rating}/10
        </span>
      </div>

      <div style={{
        display: 'grid',
        gridTemplateColumns: '1fr 1fr',
        gap: '0.5rem',
        fontSize: '0.875rem',
        color: '#718096'
      }}>
        <div>Umami: {rating.umami}</div>
        <div>Astringency: {rating.astringency}</div>
        <div>Floral: {rating.floral}</div>
        <div>Vegetal: {rating.vegetal}</div>
        <div>Nutty: {rating.nutty}</div>
        <div>Roasted: {rating.roasted}</div>
      </div>
    </div>
  );
};

// Component for rating a tea
const TeaRatingCard: React.FC<{
  tea: TeaWithDisplay;
  userId: number;
  editingRating?: RatingWithTeaName;
  onComplete: (data: any) => void;
}> = ({ tea, userId, editingRating, onComplete }) => {
  const [formData, setFormData] = useState({
    umami: editingRating?.umami || 5,
    astringency: editingRating?.astringency || 5,
    floral: editingRating?.floral || 5,
    vegetal: editingRating?.vegetal || 5,
    nutty: editingRating?.nutty || 5,
    roasted: editingRating?.roasted || 5,
    body: editingRating?.body || 5,
    rating: editingRating?.rating || 5
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    try {
      if (editingRating) {
        // Edit existing rating
        const { editRating } = await import('../services/api');
        const ratingData = {
          user_id: userId,
          tea_id: tea.id,
          tasting_id: editingRating.tasting_id || 0, // Preserve existing tasting or use default
          ...formData
        };
        await editRating(editingRating.id, ratingData);
        onComplete(ratingData);
      } else {
        // Create new rating
        const { submitRating } = await import('../services/api');
        const ratingData = {
          user_id: userId,
          tea_id: tea.id,
          tasting_id: 0, // Backend will assign default tasting
          ...formData
        };
        await submitRating(ratingData);
        onComplete(ratingData);
      }
    } catch (error) {
      console.error('Error submitting rating:', error);
    }
  };

  const handleChange = (field: string, value: number) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const RatingSlider: React.FC<{
    label: string;
    field: string;
    value: number;
  }> = ({ label, field, value }) => (
    <div style={{ marginBottom: '1rem' }}>
      <label style={{
        display: 'block',
        marginBottom: '0.5rem',
        fontWeight: 'bold',
        color: '#4a5568'
      }}>
        {label}: {value}
      </label>
      <input
        type="range"
        min="1"
        max="10"
        value={value}
        onChange={(e) => handleChange(field, Number(e.target.value))}
        style={{
          width: '100%',
          height: '6px',
          borderRadius: '3px',
          background: '#e2e8f0',
          outline: 'none',
          cursor: 'pointer'
        }}
      />
    </div>
  );

  return (
    <div style={{
      backgroundColor: 'white',
      border: '1px solid #e2e8f0',
      borderRadius: '12px',
      padding: '2rem',
      maxWidth: '500px',
      margin: '0 auto'
    }}>
      <h2 style={{
        textAlign: 'center',
        marginBottom: '2rem',
        color: '#2d3748'
      }}>
        Rate {tea.display}
      </h2>

      <form onSubmit={handleSubmit}>
        <RatingSlider label="Overall Rating" field="rating" value={formData.rating} />
        <RatingSlider label="Umami" field="umami" value={formData.umami} />
        <RatingSlider label="Astringency" field="astringency" value={formData.astringency} />
        <RatingSlider label="Floral" field="floral" value={formData.floral} />
        <RatingSlider label="Vegetal" field="vegetal" value={formData.vegetal} />
        <RatingSlider label="Nutty" field="nutty" value={formData.nutty} />
        <RatingSlider label="Roasted" field="roasted" value={formData.roasted} />
        <RatingSlider label="Body" field="body" value={formData.body} />

        <button
          type="submit"
          style={{
            width: '100%',
            backgroundColor: '#48bb78',
            color: 'white',
            border: 'none',
            padding: '1rem',
            borderRadius: '8px',
            fontSize: '1.1rem',
            fontWeight: 'bold',
            cursor: 'pointer',
            marginTop: '1rem'
          }}
        >
          {editingRating ? 'Update Rating' : 'Submit Rating'}
        </button>
      </form>
    </div>
  );
};

export default Home;
