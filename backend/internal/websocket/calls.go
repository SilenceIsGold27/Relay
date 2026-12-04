package websocket

import (
	"crypto/rand"
	"slices"
	"sync"
	"time"
)

type callCommand struct {
	Type      string `json:"type"`
	ContactID string `json:"contactId"`
	CallID    string `json:"callId"`
}

type callEvent struct {
	Type    string `json:"type"`
	CallID  string `json:"callId,omitempty"`
	Name    string `json:"name,omitempty"`
	Message string `json:"message,omitempty"`
}

type peer struct {
	userID string
	events chan callEvent
	cancel func()
}

func (p *peer) send(event callEvent) {
	select {
	case p.events <- event:
	default:
		p.cancel()
	}
}

type call struct {
	id        string
	caller    *peer
	recipient *peer
	timer     *time.Timer
	accepted  bool
}

type callHub struct {
	mu    sync.Mutex
	peers map[string][]*peer
	calls map[string]*call // Indexed by each participant's user ID.
}

func newCallHub() *callHub {
	return &callHub{peers: make(map[string][]*peer), calls: make(map[string]*call)}
}

func (h *callHub) add(p *peer) {
	h.mu.Lock()
	defer h.mu.Unlock()
	h.peers[p.userID] = append(h.peers[p.userID], p)
}

func (h *callHub) remove(p *peer) {
	h.mu.Lock()
	defer h.mu.Unlock()
	peers := slices.DeleteFunc(h.peers[p.userID], func(connected *peer) bool { return connected == p })
	if len(peers) == 0 {
		delete(h.peers, p.userID)
	} else {
		h.peers[p.userID] = peers
	}
	if active := h.calls[p.userID]; active != nil && (active.caller == p || active.recipient == p) {
		h.finish(active, "The other person disconnected.")
	}
}

func (h *callHub) start(caller *peer, recipientID, contactName, callerName string) {
	h.mu.Lock()
	defer h.mu.Unlock()
	if caller.userID == recipientID || h.calls[caller.userID] != nil || h.calls[recipientID] != nil {
		caller.send(callEvent{Type: "call.error", Message: "A participant is already in a call or unavailable."})
		return
	}
	peers := h.peers[recipientID]
	if len(peers) == 0 {
		caller.send(callEvent{Type: "call.error", Message: contactName + " is offline."})
		return
	}
	recipient := peers[len(peers)-1]
	active := &call{id: rand.Text(), caller: caller, recipient: recipient}
	h.calls[caller.userID] = active
	h.calls[recipientID] = active
	active.timer = time.AfterFunc(30*time.Second, func() {
		h.mu.Lock()
		defer h.mu.Unlock()
		if h.calls[caller.userID] == active && !active.accepted {
			h.finish(active, "The call was not answered.")
		}
	})
	caller.send(callEvent{Type: "call.ringing", CallID: active.id, Name: contactName})
	recipient.send(callEvent{Type: "call.incoming", CallID: active.id, Name: callerName})
}

func (h *callHub) accept(recipient *peer, id string) {
	h.mu.Lock()
	defer h.mu.Unlock()
	active := h.calls[recipient.userID]
	if active == nil || active.id != id || active.recipient != recipient || active.accepted {
		return
	}
	active.accepted = true
	active.timer.Stop()
	event := callEvent{Type: "call.accepted", CallID: id}
	active.caller.send(event)
	active.recipient.send(event)
}

func (h *callHub) end(p *peer, id string) {
	h.mu.Lock()
	defer h.mu.Unlock()
	active := h.calls[p.userID]
	if active == nil || active.id != id || (active.caller != p && active.recipient != p) {
		return
	}
	message := "Call ended."
	if !active.accepted && active.recipient == p {
		message = "The call was declined."
	}
	h.finish(active, message)
}

// finish is called with the hub locked.
func (h *callHub) finish(active *call, message string) {
	active.timer.Stop()
	delete(h.calls, active.caller.userID)
	delete(h.calls, active.recipient.userID)
	event := callEvent{Type: "call.ended", CallID: active.id, Message: message}
	active.caller.send(event)
	active.recipient.send(event)
}
