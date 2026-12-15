.PHONY: generate validate generate-swift generate-kotlin

generate:
	./scripts/generate.sh all

validate:
	./scripts/generate.sh validate

generate-swift:
	./scripts/generate.sh swift

generate-kotlin:
	./scripts/generate.sh kotlin

.PHONY: wallet-test wallet-serve
wallet-test:
	python3 -B -m unittest discover -s wallet -v

wallet-serve:
	python3 -B wallet/server.py
