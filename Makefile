.PHONY: generate validate generate-swift generate-kotlin

generate:
	./scripts/generate.sh all

validate:
	./scripts/generate.sh validate

generate-swift:
	./scripts/generate.sh swift

generate-kotlin:
	./scripts/generate.sh kotlin

.PHONY: wallet-test wallet-serve server seed-server server-test
wallet-test:
	python3 -B -m unittest discover -s wallet -v

wallet-serve:
	python3 -B wallet/server.py

seed-server:
	cd server && CGO_ENABLED=1 go run ./cmd/seed

server:
	cd server && CGO_ENABLED=1 go run ./cmd/server

server-test:
	cd server && CGO_ENABLED=1 go test -v ./...
