package health

import (
	"log"
	"net/http"

	"relay/backend/internal/httpresponse"
)

type Controller struct {
	service *Service
}

func NewController(service *Service) *Controller {
	return &Controller{service: service}
}

func (c *Controller) Check(w http.ResponseWriter, r *http.Request) {
	if err := c.service.Check(r.Context()); err != nil {
		log.Printf("database health check failed: %v", err)
		httpresponse.JSON(w, http.StatusServiceUnavailable, map[string]string{"status": "Unhealthy"})
		return
	}

	httpresponse.JSON(w, http.StatusOK, map[string]string{"status": "Healthy"})
}
